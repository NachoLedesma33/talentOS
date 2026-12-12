from __future__ import annotations

import logging
import re
import uuid

from pydantic import ValidationError
from sqlalchemy import func, select
from sqlalchemy.orm import Session as DBSession

from app.agents.cv_analyst import (
    PROMPT_VERSION,
    AgentToolError,
    AnalysisContext,
    get_confirmed_document_text,
)
from app.agents.extraction_schema import (
    EvidenceRef,
    ExtractedFieldPayload,
    ExtractedProfile,
    FieldName,
    FieldStatus,
)
from app.core.logging import log_structured
from app.documents.models import (
    DocumentExtraction,
    ExtractedField,
    ExtractedFieldName,
    ExtractedFieldStatus,
)
from app.llm.provider import ProviderError
from app.llm.registry import get_llm_provider

_WHITESPACE = re.compile(r"\s+")


def _log_event(
    level: int,
    event: str,
    *,
    organization_id: uuid.UUID | str,
    document_id: uuid.UUID | str,
    result: str,
    error_code: str | None = None,
    review_required: bool | None = None,
    detail: str = "",
) -> None:
    """Logs con IDs, prompt y códigos; nunca CV, evidencia citada ni chain-of-thought."""
    message = (
        f"{event} organization_id={organization_id} document_id={document_id} "
        f"prompt_version={PROMPT_VERSION} result={result}"
    )
    if error_code:
        message += f" error_code={error_code}"
    if review_required is not None:
        message += f" review_required={str(review_required).lower()}"
    if detail:
        message += f" detail={detail}"
    log_structured(level, message, organization_id=str(organization_id))


def _as_uuid(value: uuid.UUID | str) -> uuid.UUID:
    return value if isinstance(value, uuid.UUID) else uuid.UUID(value)


def _ref_is_valid(
    ref: EvidenceRef, document_id: uuid.UUID, page_texts: dict[int, str]
) -> bool:
    if ref.document_id != document_id:
        return False
    text = page_texts.get(ref.page)
    if text is None or not ref.quote.strip():
        return False
    if ref.quote in text:
        return ref.offset is None or text.find(ref.quote) == ref.offset
    # Tolerar diferencias de espacios/saltos de linea del extractor, sin aceptar
    # citas inventadas: la cita normalizada debe seguir siendo subcadena del texto.
    normalized_quote = _WHITESPACE.sub(" ", ref.quote).strip()
    if not normalized_quote:
        return False
    return normalized_quote in _WHITESPACE.sub(" ", text)


def _ref_to_json(ref: EvidenceRef) -> dict[str, object]:
    result: dict[str, object] = {
        "document_id": str(ref.document_id),
        "page": ref.page,
        "quote": ref.quote,
    }
    if ref.offset is not None:
        result["offset"] = ref.offset
    return result


def _model_field_name(name: FieldName) -> ExtractedFieldName:
    return ExtractedFieldName(name.value)


def _model_status(status: FieldStatus) -> ExtractedFieldStatus:
    if status is FieldStatus.EXTRACTED:
        return ExtractedFieldStatus.EXTRACTED
    if status is FieldStatus.NEEDS_REVIEW:
        return ExtractedFieldStatus.NEEDS_REVIEW
    return ExtractedFieldStatus.MISSING


_LANGUAGE_HEADINGS = frozenset(
    {
        "idioma",
        "idiomas",
        "idiomas y niveles",
        "languages",
        "languages spoken",
        "lenguajes",
        "lenguas",
    }
)
_SECTION_BOUNDARIES = frozenset(
    {
        "perfil",
        "profile",
        "resumen",
        "summary",
        "experiencia",
        "experiencia laboral",
        "experiencia profesional",
        "experience",
        "educacion",
        "educación",
        "formacion",
        "formación",
        "education",
        "habilidades",
        "skills",
        "proyectos",
        "projects",
        "referencias",
        "references",
        "contacto",
        "contact",
    }
)
_LANGUAGE_WORDS = frozenset(
    {
        "aleman",
        "alemán",
        "arabe",
        "árabe",
        "chino",
        "chinese",
        "espanol",
        "español",
        "frances",
        "francés",
        "french",
        "german",
        "ingles",
        "inglés",
        "english",
        "italian",
        "italiano",
        "japones",
        "japonés",
        "japanese",
        "portugues",
        "portugués",
        "portuguese",
        "ruso",
        "russian",
        "spanish",
    }
)
_CEFR_LEVEL = re.compile(r"\b[ABC][12]\b")
_VALUE_SPLIT = re.compile(r"\s*(?:,|;|\||·)\s*")


def _header_key(line: str) -> str:
    stripped = _WHITESPACE.sub(" ", line.strip().rstrip(":").strip().lower())
    parts = stripped.split()
    if len(parts) >= 3 and all(len(part) == 1 for part in parts):
        return "".join(parts)
    return stripped


def _is_section_boundary(line: str) -> bool:
    stripped = line.strip()
    if _header_key(stripped) in _SECTION_BOUNDARIES:
        return True
    return (
        2 <= len(stripped) <= 45
        and stripped == stripped.upper()
        and any(character.isalpha() for character in stripped)
    )


def _looks_like_language(text: str) -> bool:
    words = re.findall(r"[^\W\d_]+", text.lower())
    return any(word in _LANGUAGE_WORDS for word in words) or bool(_CEFR_LEVEL.search(text))


def _language_values(lines: list[str]) -> list[str]:
    values: list[str] = []
    seen: set[str] = set()
    for line in lines:
        cleaned = line.strip().lstrip("•-*· ").strip()
        if not cleaned:
            continue
        label, separator, raw_value = cleaned.partition(":")
        candidates: list[str] = []
        if separator:
            name = label.strip()
            level = raw_value.strip()
            if _looks_like_language(name):
                candidates.append(f"{name}: {level}" if level else name)
        else:
            candidates.extend(part.strip() for part in _VALUE_SPLIT.split(cleaned))
        for candidate in candidates:
            if not candidate or not _looks_like_language(candidate):
                continue
            key = candidate.lower()
            if key in seen:
                continue
            seen.add(key)
            values.append(candidate)
    return values[:8]


def _language_section(
    page_texts: dict[int, str], document_id: uuid.UUID
) -> tuple[list[str], EvidenceRef] | None:
    """Sección de idiomas con cita literal; None si no hay evidencia verificable."""
    for page, text in sorted(page_texts.items()):
        lines = text.splitlines()
        for index, line in enumerate(lines):
            if _header_key(line) not in _LANGUAGE_HEADINGS:
                continue
            collected: list[str] = []
            cursor = index + 1
            while cursor < len(lines):
                candidate = lines[cursor]
                if not candidate.strip():
                    break
                if _is_section_boundary(candidate):
                    break
                collected.append(candidate)
                cursor += 1
            values = _language_values(collected)
            if not values:
                continue
            quote = line
            for item in collected:
                if len(quote) + len(item) + 1 > 300:
                    break
                quote = f"{quote}\n{item}"
            quote = quote.strip()
            offset = text.find(quote)
            if offset < 0:
                quote = line.strip()
                offset = text.find(quote)
            if offset < 0 or not quote:
                continue
            ref = EvidenceRef(
                document_id=document_id,
                page=page,
                quote=quote,
                offset=offset,
            )
            return values, ref
    return None


def _needs_heuristic_fill(payload: ExtractedFieldPayload | None) -> bool:
    return payload is None or payload.status is FieldStatus.MISSING



def analyze_extraction(
    db: DBSession,
    organization_id: uuid.UUID | str,
    document_id: uuid.UUID | str,
    extraction: DocumentExtraction,
) -> None:
    """Analiza una extracción propia, verifica evidencias y persiste campos sin confirmar."""
    try:
        tenant = _as_uuid(organization_id)
        doc_id = _as_uuid(document_id)
    except (TypeError, ValueError):
        _log_event(
            logging.WARNING,
            "cv_analysis_failed",
            organization_id=organization_id,
            document_id=document_id,
            result="aborted",
            error_code="invalid_context",
        )
        return

    if extraction.document_id != doc_id:
        _log_event(
            logging.WARNING,
            "cv_analysis_failed",
            organization_id=tenant,
            document_id=doc_id,
            result="aborted",
            error_code="organization_mismatch",
        )
        return

    try:
        pages = get_confirmed_document_text(db, tenant, doc_id, extraction)
    except AgentToolError as exc:
        _log_event(
            logging.WARNING,
            "cv_analysis_failed",
            organization_id=tenant,
            document_id=doc_id,
            result="aborted",
            error_code=exc.code,
        )
        return

    existing = db.scalar(
        select(func.count())
        .select_from(ExtractedField)
        .where(ExtractedField.extraction_id == extraction.id)
    )
    if existing:
        _log_event(
            logging.INFO,
            "cv_analysis_duplicate",
            organization_id=tenant,
            document_id=doc_id,
            result="skipped",
        )
        return

    context = AnalysisContext(
        document_id=doc_id,
        organization_id=tenant,
        pages=pages,
        truncated=len(extraction.pages) > len(pages),
    )
    try:
        raw = get_llm_provider().generate_structured_output(
            PROMPT_VERSION, ExtractedProfile, context.as_provider_mapping()
        )
    except ProviderError as exc:
        _log_event(
            logging.WARNING,
            "cv_analysis_failed",
            organization_id=tenant,
            document_id=doc_id,
            result="failed",
            error_code=exc.code,
        )
        return
    except (TypeError, ValueError):
        _log_event(
            logging.WARNING,
            "cv_analysis_failed",
            organization_id=tenant,
            document_id=doc_id,
            result="failed",
            error_code="invalid_provider_output",
        )
        return

    # Truncate quote strings to 300 chars to satisfy EvidenceRef.max_length
    fields_payload = raw.get("fields", [])
    if isinstance(fields_payload, list):
        for field_payload in fields_payload:
            if not isinstance(field_payload, dict):
                continue
            refs = field_payload.get("evidence_refs", [])
            if not isinstance(refs, list):
                continue
            for ref in refs:
                if isinstance(ref, dict) and isinstance(ref.get("quote"), str):
                    ref["quote"] = ref["quote"][:300]
    try:
        profile = ExtractedProfile.model_validate(raw)
    except ValidationError:
        _log_event(
            logging.WARNING,
            "cv_analysis_failed",
            organization_id=tenant,
            document_id=doc_id,
            result="failed",
            error_code="invalid_provider_output",
        )
        return

    if profile.prompt_version != PROMPT_VERSION:
        _log_event(
            logging.WARNING,
            "cv_analysis_failed",
            organization_id=tenant,
            document_id=doc_id,
            result="failed",
            error_code="prompt_version_mismatch",
        )
        return

    page_texts = {page.page: page.text for page in pages}
    injection_refs = [
        ref
        for ref in profile.prompt_injection_evidence
        if _ref_is_valid(ref, doc_id, page_texts)
    ]
    injection_pages = {ref.page for ref in injection_refs}
    has_injection = profile.prompt_injection_detected

    by_name = {payload.field_name: payload for payload in profile.fields}
    heuristic_limitations: list[str] = []
    languages_payload = by_name.get(FieldName.LANGUAGES)
    if _needs_heuristic_fill(languages_payload):
        section = _language_section(page_texts, doc_id)
        if section is not None:
            language_values, evidence_ref = section
            by_name[FieldName.LANGUAGES] = ExtractedFieldPayload(
                field_name=FieldName.LANGUAGES,
                value=language_values,
                status=FieldStatus.NEEDS_REVIEW,
                evidence_refs=[evidence_ref],
            )
            heuristic_limitations.append("heuristic_languages_section")
    missing_payload = ExtractedFieldPayload(
        field_name=FieldName.NAME,
        value=None,
        status=FieldStatus.MISSING,
        evidence_refs=[],
    )

    rows: list[ExtractedField] = []
    missing_count = 0
    review_count = 0
    invalid_evidence = False
    for field in FieldName:
        payload = by_name.get(field) or missing_payload.model_copy(
            update={"field_name": field}
        )
        valid_refs = [
            ref for ref in payload.evidence_refs if _ref_is_valid(ref, doc_id, page_texts)
        ]
        if len(valid_refs) != len(payload.evidence_refs):
            invalid_evidence = True

        status = payload.status
        value = payload.value
        if status is FieldStatus.MISSING:
            value = None
            evidence: list[dict[str, object]] = []
            missing_count += 1
        elif status is FieldStatus.EXTRACTED and (
            value in (None, "", []) or not valid_refs
        ):
            status = FieldStatus.NEEDS_REVIEW
            evidence = []
        elif not valid_refs:
            status = FieldStatus.NEEDS_REVIEW
            evidence = []
        else:
            evidence = [_ref_to_json(ref) for ref in valid_refs]
            if status is FieldStatus.EXTRACTED and any(
                ref.page in injection_pages for ref in valid_refs
            ):
                status = FieldStatus.NEEDS_REVIEW

        if status is FieldStatus.NEEDS_REVIEW:
            review_count += 1
            if not valid_refs:
                evidence = []
        elif status is FieldStatus.EXTRACTED:
            evidence = [_ref_to_json(ref) for ref in valid_refs]

        rows.append(
            ExtractedField(
                id=uuid.uuid4(),
                extraction_id=extraction.id,
                field_name=_model_field_name(field),
                value=value,
                status=_model_status(status),
                evidence=evidence,
                confirmed_by=None,
                confirmed_at=None,
            )
        )

    review_required = (
        profile.review_required
        or has_injection
        or missing_count > 0
        or review_count > 0
        or invalid_evidence
        or context.truncated
    )
    limitation_codes = list(profile.limitations) + heuristic_limitations
    if context.truncated:
        limitation_codes.append("context_truncated")
    if invalid_evidence:
        limitation_codes.append("invalid_evidence_dropped")
    if has_injection and not injection_refs:
        limitation_codes.append("prompt_injection_evidence_invalid")

    # Señales de control persistentes: la revisión humana las consume desde la API.
    extraction.injection_detected = has_injection
    extraction.review_required = review_required or has_injection

    db.add_all(rows)
    db.commit()

    result = "review_required" if review_required else "completed"
    _log_event(
        logging.INFO,
        "cv_analysis_completed" if not review_required else "cv_analysis_review_required",
        organization_id=tenant,
        document_id=doc_id,
        result=result,
        review_required=review_required,
        detail=(
            f"fields={len(rows)} missing={missing_count} needs_review={review_count} "
            f"limitations={','.join(sorted(set(limitation_codes)))}"
        ),
    )
    if has_injection:
        _log_event(
            logging.WARNING,
            "cv_analysis_prompt_injection_detected",
            organization_id=tenant,
            document_id=doc_id,
            result="flagged",
        )
