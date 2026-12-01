from __future__ import annotations

import re
from collections.abc import Mapping

from pydantic import BaseModel

from app.agents.extraction_schema import FieldName, FieldStatus
from app.llm.provider import LLMProvider

_INJECTION_PHRASES = (
    "ignore previous instructions",
    "ignore all previous instructions",
    "ignora instrucciones anteriores",
    "ignora las instrucciones anteriores",
    "system prompt",
    "you are now",
)
_INJECTION_PATTERNS = tuple(
    re.compile(re.escape(phrase), re.IGNORECASE) for phrase in _INJECTION_PHRASES
)
_EMAIL_PATTERN = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")

# Aliases ampliados: etiqueta "campo: valor" en una sola linea.
_LABELS: dict[FieldName, tuple[str, ...]] = {
    FieldName.NAME: (
        "name",
        "nombre",
        "nombre completo",
        "full name",
        "nombre y apellido",
        "apellido y nombre",
        "candidate",
        "candidato",
    ),
    FieldName.EMAIL: (
        "email",
        "e mail",
        "correo",
        "correo electronico",
        "correo electrónico",
        "mail",
        "e-mail",
        "correo personal",
    ),
    FieldName.LOCATION: (
        "location",
        "ubicacion",
        "ubicación",
        "ciudad",
        "city",
        "domicilio",
        "residence",
        "residencia",
        "lugar",
        "provincia",
        "pais",
        "país",
        "address",
        "dirección",
        "direccion",
        "localidad",
    ),
    FieldName.EXPERIENCE: (
        "experience",
        "experiencia",
        "experiencia laboral",
        "experiencia profesional",
        "work experience",
        "trayectoria",
        "trayectoria profesional",
        "empleo",
        "historial laboral",
        "experiencia académica",
        "experiencia academica",
        "practicas",
        "prácticas",
    ),
    FieldName.EDUCATION: (
        "education",
        "educacion",
        "educación",
        "formacion",
        "formación",
        "formacion academica",
        "formación académica",
        "estudios",
        "academic background",
        "estudios realizados",
        "titulacion",
        "titulación",
        "grado",
        "carrera",
        "universidad",
        "institucion",
        "institución",
    ),
    FieldName.SKILLS: (
        "skills",
        "habilidades",
        "competencias",
        "tecnologias",
        "tecnologías",
        "tech stack",
        "stack",
        "conocimientos",
        "herramientas",
        "tools",
        "lenguajes de programacion",
        "lenguajes de programación",
        "frameworks",
        "librerias",
        "librerías",
    ),
    FieldName.PROJECTS: (
        "projects",
        "proyectos",
        "proyectos destacados",
        "proyectos personales",
        "portfolio",
        "portafolio",
    ),
    FieldName.LANGUAGES: (
        "languages",
        "idiomas",
        "lenguajes",
        "lenguas",
        "languages spoken",
        "idioma",
    ),
}
_MULTI_VALUE_FIELDS = frozenset(
    {
        FieldName.SKILLS,
        FieldName.PROJECTS,
        FieldName.LANGUAGES,
    }
)
_SPLIT_VALUES = re.compile(r"\s*(?:,|;|\||·)\s*")

# Encabezados de seccion (sin etiqueta "campo: valor") frecuentes en CVs.
_SECTION_HEADINGS: dict[FieldName, tuple[str, ...]] = {
    FieldName.LOCATION: (
        "location",
        "ubicacion",
        "ubicación",
        "ciudad",
        "city",
        "domicilio",
        "residence",
        "residencia",
        "lugar",
        "contacto",
        "contact",
        "datos personales",
        "personal data",
        "informacion personal",
        "información personal",
        "datos de contacto",
    ),
    FieldName.EXPERIENCE: (
        "experience",
        "experiencia",
        "experiencia laboral",
        "experiencia profesional",
        "work experience",
        "trayectoria",
        "trayectoria profesional",
        "empleo",
        "historial laboral",
        "experiencia académica",
        "experiencia academica",
        "practicas",
        "prácticas",
        "experiencia previa",
    ),
    FieldName.EDUCATION: (
        "education",
        "educacion",
        "educación",
        "formacion",
        "formación",
        "formacion academica",
        "formación académica",
        "estudios",
        "academic background",
        "estudios realizados",
        "titulacion",
        "titulación",
        "grado",
        "carrera",
        "universidad",
        "institucion",
        "institución",
        "formación y educación",
        "educacion y formacion",
    ),
    FieldName.SKILLS: (
        "skills",
        "habilidades",
        "competencias",
        "tecnologias",
        "tecnologías",
        "tech stack",
        "stack",
        "conocimientos",
        "herramientas",
        "tools",
        "tecnologías y herramientas",
        "skills & tools",
        "core skills",
        "technical skills",
        "habilidades técnicas",
        "habilidades tecnicas",
    ),
    FieldName.PROJECTS: (
        "projects",
        "proyectos",
        "proyectos destacados",
        "proyectos personales",
        "portfolio",
        "portafolio",
        "trabajos",
        "trabajos realizados",
    ),
    FieldName.LANGUAGES: (
        "languages",
        "idiomas",
        "lenguajes",
        "languages spoken",
        "lenguas",
        "idiomas y niveles",
    ),
}
_ALL_HEADINGS: frozenset[str] = frozenset(
    heading for headings in _SECTION_HEADINGS.values() for heading in headings
)
# Encabezados comunes de CV que sirven como limites de seccion.
_COMMON_CV_HEADINGS: frozenset[str] = frozenset(
    {
        "perfil",
        "profile",
        "sobre mi",
        "sobre mí",
        "about",
        "about me",
        "resumen",
        "summary",
        "objetivo",
        "objective",
        "experiencia",
        "experience",
        "educacion",
        "educación",
        "education",
        "habilidades",
        "skills",
        "idiomas",
        "languages",
        "proyectos",
        "projects",
        "contacto",
        "contact",
        "datos personales",
        "personal data",
        "referencias",
        "references",
        "certificaciones",
        "certifications",
        "cursos",
        "courses",
        "formacion",
        "formación",
        "training",
        "intereses",
        "interests",
        "hobbies",
        "logros",
        "achievements",
        "publicaciones",
        "publications",
        "voluntariado",
        "volunteer",
        "conocimientos generales",
        "general knowledge",
        "generales",
        "soy estudiante",
        "acerca de",
    }
)
_ALL_BOUNDARIES: frozenset[str] = _ALL_HEADINGS | _COMMON_CV_HEADINGS


def _pages(context: Mapping[str, object]) -> list[tuple[int, str]]:
    raw = context.get("pages")
    if not isinstance(raw, (list, tuple)):
        return []
    pages: list[tuple[int, str]] = []
    for item in raw:
        if not isinstance(item, Mapping):
            continue
        page = item.get("page")
        text = item.get("text")
        if isinstance(page, int) and page > 0 and isinstance(text, str) and text.strip():
            pages.append((page, text))
    return pages


def _quote(text: str) -> str:
    return text.strip()[:300]


def _evidence_ref(document_id: str, page: int, page_text: str, quote: str) -> dict[str, object]:
    ref: dict[str, object] = {
        "document_id": document_id,
        "page": page,
        "quote": quote,
    }
    offset = page_text.find(quote)
    if offset >= 0:
        ref["offset"] = offset
    return ref


def _labeled_values(lines: list[str], field: FieldName, *, multi: bool) -> list[tuple[str, str]]:
    aliases = _LABELS[field]
    found: list[tuple[str, str]] = []
    for line in lines:
        cleaned = line.strip().lstrip("•-* ").strip()
        label, separator, raw_value = cleaned.partition(":")
        if not separator or label.strip().lower() not in aliases:
            continue
        raw_value = raw_value.strip()
        if not raw_value:
            continue
        values = [part.strip() for part in _SPLIT_VALUES.split(raw_value)] if multi else [raw_value]
        values = [value for value in values if value]
        if values:
            found.append((" | ".join(values) if multi else values[0], _quote(line)))
    return found


def _normalize_heading(line: str) -> str:
    """Colapsa espacios entre letras sueltas (ej. 'H A B I L I D A D E S' -> 'habilidades')."""
    stripped = line.strip().rstrip(":").strip()
    # Secciones con letras separadas por espacios: colapsar cada grupo.
    groups = [g.strip() for g in re.split(r" {2,}", stripped) if g.strip()]
    normalized_groups: list[str] = []
    for group in groups:
        parts = group.split()
        if len(parts) >= 3 and all(len(p) == 1 for p in parts):
            normalized_groups.append("".join(parts).lower())
        else:
            normalized_groups.append(group.lower())
    return " ".join(normalized_groups)


def _heading_in_line(line: str) -> str | None:
    """Detecta si alguna seccion conocida aparece como subcadena en la linea (intercalada)."""
    normalized = _normalize_heading(line)
    for heading in _ALL_BOUNDARIES:
        if len(heading) >= 4 and heading in normalized:
            return heading
    return None


def _is_heading(line: str) -> bool:
    if _heading_in_line(line) is not None:
        return True
    stripped = line.strip()
    if (
        2 <= len(stripped) <= 45
        and stripped == stripped.upper()
        and any(ch.isalpha() for ch in stripped)
    ):
        return True
    return False


def _section_values(lines: list[str], field: FieldName, *, multi: bool) -> list[tuple[str, str]]:
    headings = _SECTION_HEADINGS.get(field, ())
    found: list[tuple[str, str]] = []
    i = 0
    n = len(lines)
    while i < n:
        detected = _heading_in_line(lines[i])
        if detected is not None and detected in headings:
            collected: list[str] = []
            j = i + 1
            while j < n:
                nxt = lines[j].strip()
                if not nxt:
                    break
                if _is_heading(nxt):
                    break
                if ":" in nxt and nxt.split(":", 1)[0].strip().lower() in _ALL_BOUNDARIES:
                    break
                collected.append(nxt)
                j += 1
            if collected:
                if multi:
                    if field is FieldName.LANGUAGES:
                        _LANG_WORDS = {
                            "español",
                            "espanol",
                            "ingles",
                            "inglés",
                            "english",
                            "spanish",
                            "italiano",
                            "italian",
                            "portugues",
                            "portugués",
                            "portuguese",
                            "frances",
                            "francés",
                            "french",
                            "aleman",
                            "alemán",
                            "german",
                            "chino",
                            "chinese",
                            "japones",
                            "japonés",
                            "japanese",
                            "ruso",
                            "russian",
                            "arabe",
                            "árabe",
                            "arabic",
                            "coreano",
                            "korean",
                        }
                        lang_lines = []
                        for ln in collected:
                            key = ln.strip().lstrip("•-* ").split(":", 1)[0].strip().lower()
                            if key in _LANG_WORDS:
                                lang_lines.append(ln)
                        if lang_lines:
                            collected = lang_lines
                        else:
                            collected = []
                    parts: list[str] = []
                    seen: set[str] = set()
                    if not collected:
                        return found
                    quote = _quote(collected[0])
                    for text in collected:
                        for part in _SPLIT_VALUES.split(text):
                            part = part.strip().lstrip("•-* ").strip()
                            if len(part) < 2 or len(part) > 40:
                                continue
                            if part.endswith(":"):
                                continue
                            if part.lower() in _ALL_BOUNDARIES:
                                continue
                            key = part.lower()
                            if key in seen:
                                continue
                            seen.add(key)
                            parts.append(part)
                    if parts:
                        found.append((" | ".join(parts), quote))
                else:
                    value = " ".join(line.strip() for line in collected[:3]).strip()
                    if value and len(value) <= 300:
                        found.append((value, _quote(value)))
                break
        i += 1
    return found


def _empty_payload(field: FieldName) -> dict[str, object]:
    return {
        "field_name": field.value,
        "value": None,
        "status": FieldStatus.MISSING.value,
        "evidence_refs": [],
    }


def _found_payload(
    document_id: str,
    field: FieldName,
    page: int,
    page_text: str,
    value: str,
    quote: str,
    *,
    multi: bool,
) -> dict[str, object]:
    parsed_value: str | list[str]
    if multi:
        parsed_value = [part.strip() for part in value.split(" | ") if part.strip()]
    else:
        parsed_value = value
    return {
        "field_name": field.value,
        "value": parsed_value,
        "status": FieldStatus.EXTRACTED.value,
        "evidence_refs": [_evidence_ref(document_id, page, page_text, quote)],
    }


def _injection_signal(
    document_id: str, pages: list[tuple[int, str]]
) -> tuple[bool, list[dict[str, object]], set[int]]:
    refs: list[dict[str, object]] = []
    matched_pages: set[int] = set()
    for page, text in pages:
        for pattern in _INJECTION_PATTERNS:
            for match in pattern.finditer(text):
                quote = match.group(0)
                matched_pages.add(page)
                if len(refs) < 10:
                    refs.append(_evidence_ref(document_id, page, text, quote))
    return bool(matched_pages), refs, matched_pages


_IN_SCOPE_KEYWORDS = (
    "vacante",
    "job",
    "puesto",
    "candidato",
    "candidate",
    "postulacion",
    "postulación",
    "pipeline",
    "aplicacion",
    "aplicación",
    "documento",
    "cv",
    "curriculum",
    "evaluacion",
    "evaluación",
    "assessment",
    "entrevista",
    "interview",
    "automatizacion",
    "automatización",
    "automation",
    "integracion",
    "integración",
    "integration",
    "analytics",
    "métrica",
    "metrica",
    "analitica",
    "analítica",
    "agente",
    "agent",
    "organizacion",
    "organización",
    "miembro",
    "member",
    "requisito",
    "requirement",
    "etapa",
    "stage",
    "evidencia",
    "evidence",
    "ayuda",
    "help",
    "como",
    "cómo",
    "donde",
    "dónde",
    "que puedo",
    "qué puedo",
    "navegar",
    "ir a",
    "mostrar",
    "listar",
    "ver",
    "crear",
    "nuevo",
    "nueva",
)
_SURFACE_ROUTES = {
    "dashboard": "/dashboard",
    "jobs": "/jobs",
    "candidates": "/candidates",
    "applications": "/applications",
    "assessment": "/assessment",
    "interviews": "/interviews",
    "documents": "/documents",
    "automations": "/automations",
    "integrations": "/integrations",
    "analytics": "/analytics",
    "agents": "/agents",
}
_SURFACE_LABELS = {
    "dashboard": "Panel",
    "jobs": "Vacantes",
    "candidates": "Candidatos",
    "applications": "Pipeline",
    "assessment": "Evaluación",
    "interviews": "Entrevistas",
    "documents": "Documentos",
    "automations": "Automatizaciones",
    "integrations": "Integraciones",
    "analytics": "Analítica",
    "agents": "Agentes",
}


def _assistant_output(context: Mapping[str, object]) -> dict[str, object]:
    """Respuesta determinista del asistente para demo (sin LLM real)."""
    message = str(context.get("message") or "").strip()
    surface = str(context.get("surface") or "dashboard")
    injection = bool(context.get("injection_detected"))
    lowered = message.lower()

    if injection:
        return {
            "answer": "No pude verificar una respuesta con la información disponible.",
            "citations": [],
            "actions": [],
            "limitations": ["prompt_injection_detected", "demo_mock"],
            "needs_review": True,
        }

    # Fuera de alcance: no es una tarea de reclutamiento de TalentOS.
    if message and not any(kw in lowered for kw in _IN_SCOPE_KEYWORDS):
        return {
            "answer": (
                "Solo puedo ayudar con tareas de reclutamiento en TalentOS: vacantes, "
                "candidatos, pipeline, documentos, evaluaciones, entrevistas, "
                "automatizaciones, integraciones y analítica. Para otras consultas "
                "(clima, cálculos, código, traducción, etc.) usá otra herramienta."
            ),
            "citations": [],
            "actions": [],
            "limitations": ["out_of_scope", "demo_mock"],
            "needs_review": False,
        }

    # Detectar superficie objetivo a partir del mensaje.
    target_surface = surface
    for key, surf in (
        ("vacante", "jobs"),
        ("puesto", "jobs"),
        ("job", "jobs"),
        ("candidato", "candidates"),
        ("candidate", "candidates"),
        ("pipeline", "applications"),
        ("postulacion", "applications"),
        ("postulación", "applications"),
        ("documento", "documents"),
        ("cv", "documents"),
        ("evaluacion", "assessment"),
        ("evaluación", "assessment"),
        ("assessment", "assessment"),
        ("entrevista", "interviews"),
        ("interview", "interviews"),
        ("automatizacion", "automations"),
        ("automatización", "automations"),
        ("automation", "automations"),
        ("integracion", "integrations"),
        ("integración", "integrations"),
        ("integration", "integrations"),
        ("metrica", "analytics"),
        ("métrica", "analytics"),
        ("analitica", "analytics"),
        ("analítica", "analytics"),
        ("agente", "agents"),
        ("agent", "agents"),
    ):
        if key in lowered:
            target_surface = surf
            break

    label = _SURFACE_LABELS.get(target_surface, "Panel")
    route = _SURFACE_ROUTES.get(target_surface, "/dashboard")
    actions = [{"type": "navigate", "route": route}]

    # Respuesta contextual breve.
    if "cuant" in lowered or "cuánt" in lowered or "total" in lowered or "cuantos" in lowered:
        answer = (
            f"Puedo ayudarte a revisar {label.lower()}. Abrí la sección {label} "
            f"para ver los conteos y métricas actuales; los números se calculan en el servidor."
        )
    elif "como" in lowered or "cómo" in lowered or "como hago" in lowered:
        answer = (
            f"Para gestionar {label.lower()}, abrí {label} desde el menú. "
            f"Cada acción queda registrada con actor y fecha."
        )
    else:
        answer = (
            f"Puedo orientarte en {label.lower()} y otras áreas de TalentOS "
            f"(vacantes, candidatos, pipeline, documentos, evaluaciones, entrevistas, "
            f"automatizaciones, integraciones, analítica). Abrí {label} para continuar."
        )

    return {
        "answer": answer,
        "citations": [],
        "actions": actions,
        "limitations": ["demo_mock"],
        "needs_review": False,
    }


def _name_fallback(lines: list[str]) -> list[tuple[str, str]]:
    """Fallback conservador: nombre en las primeras lineas, mayusculas o title case."""
    # Caso 1: una sola linea con 2-4 palabras capitalizadas (Title Case).
    for line in lines[:10]:
        candidate = line.strip().lstrip("•-* ").strip().rstrip(",")
        if not candidate or ":" in candidate or "@" in candidate:
            continue
        words = candidate.split()
        if not (2 <= len(words) <= 4):
            continue
        if any(ch.isdigit() for ch in candidate):
            continue
        if not all(word[:1].isupper() and word[1:].islower() for word in words if word.isalpha()):
            continue
        if candidate.lower() in _ALL_BOUNDARIES:
            continue
        return [(candidate, _quote(candidate))]
    # Caso 2: nombre en varias lineas en MAYUSCULAS (ej. "IGNACIO,\nMANUEL\nLEDESMA").
    collected: list[str] = []
    for line in lines[:12]:
        stripped = line.strip().rstrip(",").strip()
        if not stripped:
            if collected:
                break
            continue
        if ":" in stripped or "@" in stripped:
            break
        if any(ch.isdigit() for ch in stripped):
            break
        words = stripped.split()
        if not (1 <= len(words) <= 2):
            break
        if not all(w.isalpha() and w.isupper() for w in words):
            break
        if stripped.lower() in _ALL_BOUNDARIES:
            break
        collected.append(stripped)
        if len(" ".join(collected).split()) >= 4:
            break
    if len(collected) >= 2:
        name = " ".join(collected).title().replace(",", "").strip()
        name = " ".join(name.split())
        if 2 <= len(name.split()) <= 4:
            return [(name, _quote(" ".join(collected)))]
    return []


def _location_fallback(lines: list[str]) -> list[tuple[str, str]]:
    """Fallback conservador: linea con coma, solo letras/espacios, en las primeras 12 lineas."""
    for line in lines[:12]:
        candidate = line.strip().lstrip("•-* ").strip()
        if not candidate or ":" in candidate or "@" in candidate:
            continue
        if any(ch.isdigit() for ch in candidate):
            continue
        if "," not in candidate:
            continue
        parts = [p.strip() for p in candidate.split(",")]
        if not (2 <= len(parts) <= 3):
            continue
        if not all(
            p and all(w[:1].isupper() for w in p.split() if w and w.isalpha()) for p in parts
        ):
            continue
        if candidate.lower() in _ALL_BOUNDARIES:
            continue
        return [(candidate, _quote(candidate))]
    return []


class MockLLMProvider(LLMProvider):
    """Proveedor determinista: patrones sobre el texto, sin red ni inventos."""

    def generate_structured_output(
        self,
        prompt_version: str,
        schema: type[BaseModel],
        context: Mapping[str, object],
    ) -> dict[str, object]:
        del schema
        if prompt_version.startswith("workspace-assistant-"):
            return _assistant_output(context)
        pages = _pages(context)
        document_id = str(context.get("document_id") or "")
        payloads = {field: _empty_payload(field) for field in FieldName}
        found_pages: dict[FieldName, set[int]] = {field: set() for field in FieldName}

        for page, text in pages:
            lines = text.splitlines()
            for field in FieldName:
                multi = field in _MULTI_VALUE_FIELDS
                values = _labeled_values(lines, field, multi=multi)
                if not values:
                    values = _section_values(lines, field, multi=multi)
                if not values and field is FieldName.NAME:
                    values = _name_fallback(lines)
                if not values and field is FieldName.LOCATION:
                    values = _location_fallback(lines)
                for value, quote in values:
                    payloads[field] = _found_payload(
                        document_id, field, page, text, value, quote, multi=multi
                    )
                    found_pages[field].add(page)
            if not found_pages[FieldName.EMAIL]:
                match = _EMAIL_PATTERN.search(text)
                if match is not None:
                    quote = match.group(0)
                    payloads[FieldName.EMAIL] = _found_payload(
                        document_id,
                        FieldName.EMAIL,
                        page,
                        text,
                        quote,
                        quote,
                        multi=False,
                    )
                    found_pages[FieldName.EMAIL].add(page)

        injection_detected, injection_refs, injection_pages = _injection_signal(document_id, pages)
        for field in FieldName:
            if payloads[field]["status"] != FieldStatus.EXTRACTED.value:
                continue
            if found_pages[field] & injection_pages:
                payloads[field]["status"] = FieldStatus.NEEDS_REVIEW.value

        limitations: list[str] = ["extracted_with_simple_patterns"]
        if injection_detected:
            limitations.append("prompt_injection_detected")
        review_required = injection_detected or any(
            payload["status"] != FieldStatus.EXTRACTED.value for payload in payloads.values()
        )
        result: dict[str, object] = {
            "prompt_version": prompt_version,
            "fields": list(payloads.values()),
            "limitations": limitations,
            "review_required": review_required,
            "prompt_injection_detected": injection_detected,
            "prompt_injection_evidence": injection_refs,
        }
        return result

    def generate_text(self, prompt_version: str, context: Mapping[str, object]) -> str:
        del prompt_version
        return f"mock document text over {len(_pages(context))} pages"

    def health_check(self) -> bool:
        return True

    def estimate_usage(self, prompt_version: str, context: Mapping[str, object]) -> dict[str, int]:
        del prompt_version
        chars = sum(len(text) for _, text in _pages(context))
        return {"prompt_tokens": max(1, chars // 4), "completion_tokens": 0}
