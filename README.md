# TalentOS

[![CI](https://github.com/NachoLedesma33/talentOS/actions/workflows/ci.yml/badge.svg)](https://github.com/NachoLedesma33/talentOS/actions/workflows/ci.yml)

<img src="apps/web/public/hero-talentos.jpg" alt="Ilustración: dos personas revisan una postulación con evidencia y aprobación humana." width="100%">

## Reclutamiento con evidencia, no con corazonadas

TalentOS es un workspace B2B para equipos de selección que quieren avanzar más rápido sin renunciar al criterio. Reúne vacantes, candidatos, documentos, evaluaciones, entrevistas, automatizaciones y trazabilidad en una sola aplicación.

La promesa es simple: **menos trabajo repetitivo, más contexto verificable**. Cada resultado de IA muestra de dónde viene. Cada brecha se dice sin relleno. Cada acción sensible espera a una persona.

TalentOS **no decide a quién contratar ni descarta candidatos automáticamente**. Ordena el proceso, expone la evidencia y deja el criterio humano donde tiene que estar.

**Estado actual:** demo funcional y reproducible. Fases 0–14, 17 y 18 cerradas; Fase 16 en hardening; release público (Fase 15) no iniciado. Evidencia reciente: CI [`46803391578`](https://github.com/NachoLedesma33/talentOS/actions/runs/46803391578) en verde, con `592` tests de backend, `133` de frontend y `33` E2E passed / `1` skipped (2026-12-02).

---

## Para quién es

- **Recruiters:** menos carga manual al preparar vacantes, revisar CVs y contrastar requisitos.
- **Hiring managers:** adecuación explicada por criterio, con fuente, brechas y limitaciones.
- **Administradores:** control de organización, roles, integraciones y actividad.
- **Evaluadores técnicos:** guías de entrevista alineadas a requisitos y feedback sin puntajes automáticos.
- **Equipos de producto o IA:** ejemplo concreto de agentes con herramientas cerradas, aprobaciones y trazas auditables.

---

## Qué podés hacer

| Módulo | Qué resuelve | Lo que ves |
|---|---|---|
| **Workspace de reclutamiento** | Vacantes versionadas, requisitos explícitos, candidatos, postulaciones, notas e historial. | Un pipeline con contexto, no una hoja de cálculo dispersa. |
| **Document Intelligence** | Subida segura de PDF/DOCX y extracción con página y fragmento. | Campos confirmados o corregidos por una persona; nunca texto inventado. |
| **Matching con evidencia** | Comparación candidato ↔ requisitos sin score ni descarte automático. | Estados `supported`, `partial`, `not_found` y `needs_review`, con citas y brechas. |
| **Interview Assistant** | Guías y preguntas por requisito, con políticas anti-discriminación ES/EN. | Borradores revisables, historial de revisiones y feedback sin decisión automática. |
| **Automation Studio** | Reglas por evento, condición y acción; dry-run, idempotencia y anti-ciclos. | Tareas y borradores trazados; la regla no se activa sola. |
| **Integraciones y webhooks** | Secretos cifrados por organización, firma HMAC anti-replay, dedupe y outbox con reintentos. | Correo sandbox y efectos externos siempre pendientes de aprobación. |
| **Agent Control Center** | Ejecuciones, eventos, errores, aprobaciones y cancelación. | Traza correlacionada por vacante/candidato, con retención de 30 días. |
| **Simulation Lab** | Dataset sintético v1.0.0 y evaluadores deterministas. | Regresiones por prompt/proveedor, inyección, timeouts y fallos simulados. |
| **Analytics** | Métricas operativas del proceso. | Estimaciones declaradas como tales, con estados vacío/carga/error. |
| **Asistente de workspace** | Preguntas sobre la organización activa y acciones propuestas dentro de TalentOS. | Respuestas con citas verificables y botones `Aplicar` / `Descartar`. |

La interfaz es bilingüe (`es`/`en`) y viene con navegación por teclado, saltos al contenido, tablas accesibles y estados de evidencia etiquetados.

---

## El recorrido, de punta a punta

1. **Preparar la vacante.** Definís cargo, modalidad, nivel y requisitos medibles. Cada cambio queda versionado.
2. **Sumar candidatos.** Altas manuales o documentos PDF/DOCX; el texto se procesa en el worker con contexto de organización.
3. **Confirmar evidencia.** Extracción con página y fragmento; lo dudoso se marca para revisión humana.
4. **Contrastar requisitos.** El matching explica qué se respalda, qué falta y qué necesita revisión. Sin puntaje mágico.
5. **Preparar entrevistas.** Guías y preguntas derivadas de requisitos y brechas, con revisión antes de publicar.
6. **Automatizar con freno.** Borradores, tareas y aprobaciones; ningún efecto externo se dispara sin decisión humana.
7. **Ver y auditar.** Ejecuciones, eventos, aprobaciones y métricas en un mismo lugar.

El asistente recorre ese mismo camino dentro de la sesión: responde con citas y propone acciones tipadas. Nunca navega libre, ejecuta JavaScript, consulta SQL ni toca otra cuenta.

---

## Confianza por diseño

- **Backend como autoridad:** permisos, estados y reglas viven en FastAPI; el frontend solo muestra y solicita.
- **Multi-tenancy real:** todo recurso lleva `organization_id`; cada consulta se limita a la organización autenticada y hay tests cross-tenant.
- **Roles efectivos:** owner, admin, recruiter, reviewer y viewer; el superadmin demo no amplía el tenant.
- **Human-in-the-loop:** borradores, cambios de etapa, publicaciones y efectos externos requieren confirmación o aprobación persistida.
- **Sin inferencias protegidas:** no se clasifica por atributos sensibles ni se inventa experiencia, títulos ni evidencia.
- **Sin secretos en el repo:** `.env` se ignora; claves de integración cifradas; logs sin CV completo, emails, tokens ni contraseñas.
- **Contratos validados:** Pydantic en entrada/salida, IDs públicos UUID, fechas UTC, enums cerrados y `request_id`/`correlation_id` en trazas.
- **Proveedores intercambiables:** `LLMProvider` con implementaciones `mock`, `local`, `remote` y `openai` (compatible OpenAI/OpenRouter); cambiar el proveedor no cambia permisos.

---

## Asistente virtual de workspace

Panel conversacional integrado en las pantallas del workspace. Responde sobre la organización activa y propone:

- `explain`: texto con citas verificables de documentos y recursos del tenant.
- `navigate`: ruta interna permitida, confirmada por el usuario.
- `fill_form`: `patch` validado contra un `form_id` permitido; campos sensibles quedan vacíos.
- `create_draft`: borradores en dominio, con rol y revisión humana.
- `request_approval`: efecto externo en espera de `Approval`.

Tools cerradas por contrato, cotas por ejecución, idempotencia en escrituras y salidas validadas antes de llegar a la UI. Un `viewer` puede explicar y navegar, pero no proponer escrituras. Un recurso de otra organización responde `not_available` sin revelar que existe.

Con `LLM_PROVIDER=mock` el backend marca la limitación `demo_mock` y la interfaz muestra **“Demo limitada”**. No hay RAG, historial persistente ni búsqueda semántica en este alcance. Decisión registrada en [ADR-020](docs/decisions/ADR-020-asistente-virtual.md).

---

## Demo sintética

El entorno `local` arranca sin credenciales pagas. El seed crea una organización de ejemplo con vacantes versionadas, requisitos, candidatos, postulaciones, documentos con evidencia, evaluaciones, guía de entrevista, borrador de mensaje, regla de automatización en `draft` y aprobaciones resueltas/rechazadas. Todo dato es sintético.

Para cargarla, configurá `TALENTOS_SUPERADMIN_PASSWORD` en `.env` y ejecutá:

```powershell
docker compose exec -T api alembic upgrade head
docker compose exec -T api python -m scripts.seed_demo seed
```

`python -m scripts.seed_demo reset` reinicia la demo sin tocar otras organizaciones. El seed solo se permite en `local`/`test`.

### Proveedores LLM opcionales

Con Ollama en `http://127.0.0.1:11434` podés usar `qwen3:4b` sin credenciales ni pesos en el repositorio:

```env
LLM_PROVIDER=local
LLM_BASE_URL=http://127.0.0.1:11434
LLM_MODEL=qwen3:4b
LLM_TIMEOUT_SECONDS=180
```

También podés usar un endpoint compatible OpenAI (por ejemplo un modelo gratuito de OpenRouter) con `LLM_PROVIDER=openai`, `LLM_BASE_URL` y `LLM_API_KEY`. Si el proveedor agota su cuota o no está disponible, el asistente cae a `mock` y la interfaz muestra un aviso claro de límite de uso; nunca deja una respuesta sin explicación.

Es una opción, no un requisito. La latencia depende de hardware, contexto y de que el modelo esté cargado: la medición puntual con Ollama fue `2.76 s` cargado y `108 s` en frío. Detalle en [ADR-021](docs/decisions/ADR-021-proveedor-local-y-demo-limitada.md) y [docs/ENVIRONMENTS.md](docs/ENVIRONMENTS.md).

---

## Stack

| Capa | Tecnología |
|---|---|
| Web | Next.js + TypeScript + Tailwind CSS |
| API | Python 3.12 + FastAPI + Pydantic |
| Persistencia | PostgreSQL + SQLAlchemy 2.x + Alembic |
| Async / cola | Redis + Celery |
| Agentes | LangGraph con checkpoints por organización |
| Archivos | Storage local privado / compatible S3 |
| Calidad | pytest, Vitest, Playwright, Ruff, mypy, ESLint |
| Local / CI | Docker Compose + GitHub Actions |

---

## Inicio rápido

1. Clonar el repositorio y entrar en la raíz.
2. Copiar `.env.example` a `.env` (sin secretos reales; modo mock por defecto).
3. Levantar todo el entorno local:

```powershell
docker compose up -d
```

4. Aplicar migraciones y cargar la demo sintética (pasos de la sección anterior).
5. Verificar: web en `http://localhost:3000` y API en `http://localhost:8000/health`.
   `GET /ready` comprueba PostgreSQL y Redis; responde `503` si alguna dependencia falla.

Para detener el entorno y conservar los volúmenes:

```powershell
docker compose down
```

`docker compose down -v` borra los volúmenes: úsalo solo si querés empezar de cero.

---

### Atajos

Desde la raíz del repositorio (Windows/PowerShell):

```powershell
npm run demo          # levanta Docker, migra, seed y espera health
npm run demo:down     # detiene el entorno conservando volúmenes
npm run check         # backend + frontend: lint, typecheck y unitarios
npm run check:full    # agrega build de Next y E2E de Playwright
```

`npm run demo` crea `.env` desde `.env.example` si falta. El seed resetea solo la organización demo; usá `npm run demo -- -SkipSeed` para conservarla.

---

## Desarrollo local sin Docker

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -e "apps/api[dev]"
cd apps/api
python -m pytest -q
uvicorn app.main:app --reload
```

Comandos de validación aplicables:

```powershell
cd apps/api
python -m ruff check .
python -m mypy app
python -m pytest -q
```

```powershell
cd apps/web
npm run typecheck
npm run lint
npm test -- --run
npm run build
npm run test:e2e
```

Los checks se ejecutan también en CI antes de cualquier despliegue. No se desactivan para obtener una validación artificial.

---

## Documentación

- [SDD del producto](TalentOS_SDD.md) — visión, requerimientos, arquitectura y principios no negociables.
- [Roadmap](TalentOS_ROADMAP.md) — fases, criterios de cierre y evidencia real.
- [Reglas del repositorio](AGENTS.md) — stack, límites y Definition of Done.
- [Decisiones arquitectónicas](docs/decisions/) — ADR-001 a ADR-021.
- [Flujo de desarrollo](docs/DEVELOPMENT_WORKFLOW.md) — plantillas de tarea y política de evidencia.
- [Entornos y configuración](docs/ENVIRONMENTS.md) — versiones, variables y proveedor local.
- [Revisión de seguridad](docs/security-review.md) — threat model y riesgos aceptados solo para demo/local.
- [Política de privacidad](docs/privacy-policy.md) y [términos](docs/terms-of-service.md).

---

## Límites conocidos

- No hay decisiones automáticas de contratación, descarte, scoring ni inferencia de atributos protegidos.
- No hay videollamadas, calendario externo, reconocimiento facial, análisis de voz ni scraping de portales.
- Las integraciones reales requieren credenciales y aprobación; la demo usa sandbox y datos sintéticos.
- El asistente no tiene RAG, memoria persistente ni búsqueda semántica; con mock muestra aviso de demo limitada.
- El proveedor local puede tener una primera carga lenta; no se promete latencia fija.
- El release público (Fase 15) no está iniciado: esto es una demo técnica, no un lanzamiento comercial.

---

TalentOS se construyó con una regla rectora: **una cadena vertical completa antes que funcionalidades sueltas** — vacante → candidato → CV → evidencia → matching → revisión → automatización aprobada → auditoría.
