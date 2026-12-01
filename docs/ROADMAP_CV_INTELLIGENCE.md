# TalentOS — Roadmap: Universal CV Intelligence

> Roadmap de implementación basado en el análisis de heurísticas de document intelligence.
> Priorizado por impacto y factibilidad con heurísticas puras (sin LLM pago).

## Estado actual (Fase 0-1 ✅)

- ✅ PyMuPDF layout-aware (sort=True) con fallback pypdf.
- ✅ Secciones por diccionario multilingüe (es/en).
- ✅ Encabezados espaciados (H A B I L I D A D E S → habilidades).
- ✅ Extracción de 8 campos con evidencia (quote + offset + page).
- ✅ Inyección de prompt detectada y marcada.
- ✅ Confianza por campo (EXTRACTED / NEEDS_REVIEW / MISSING).
- ✅ Revisión humana + confirmación.
- ✅ Normalización básica (split por delimitadores, dedup).
- ✅ Límites de tamaño/páginas.
- ✅ Tests: 15 llm_provider + 29 cv_analyst.

## Lo que se implementará (heurísticas puras, sin LLM)

### P0 — Imprescindibles (base del parser)

| # | Tarea | Archivo | Esfuerzo | Estado |
|---|---|---|---|---|
| 1 | Clustering de columnas por coordenada x (gap detection) | extraction.py | 2d | 🔲 |
| 2 | Reconstrucción de líneas por y-coordinate (agrupar spans) | extraction.py | 1d | 🔲 |
| 3 | Detección de encabezados por tipografía (tamaño, negrita) | extraction.py | 2d | 🔲 |
| 4 | Detección de secciones no convencionales | mock.py | 1d | 🔲 |
| 5 | Extracción de nombre por prominencia (primer bloque destacado) | mock.py | 1d | 🔲 |
| 6 | Fechas: MM/YYYY, DD/MM/YYYY, nombres de meses, rangos, "Present/Actualidad" | mock.py | 2d | 🔲 |
| 7 | Teléfono: prefijos, códigos de país, reconstrucción | mock.py | 1d | 🔲 |
| 8 | URLs: LinkedIn, GitHub, portfolio (regex + normalización) | mock.py | 1d | 🔲 |
| 9 | Recuperación parcial (no descartar todo si falla un campo) | analysis.py | 1d | ✅ |

### P1 — Robustez documental

| # | Tarea | Archivo | Esfuerzo | Estado |
|---|---|---|---|---|
| 10 | Normalización de skills (JS→JavaScript, K8s→Kubernetes, etc.) | skill_normalizer.py | 2d | 🔲 |
| 11 | Diccionario de sinónimos multilingüe (es/en) | mock.py | 1d | 🔲 |
| 12 | Detección de certificaciones (nombre, emisor, fecha) | mock.py + schema | 2d | 🔲 |
| 13 | Detección de idiomas con niveles CEFR | mock.py | 1d | 🔲 |
| 14 | Proyectos: nombre, descripción, tecnologías, URLs | mock.py | 1d | 🔲 |
| 15 | Reconstrucción multipágina (continuar secciones entre páginas) | extraction.py | 1d | 🔲 |
| 16 | Detección de contradicciones (fechas incompatibles, ubicaciones múltiples) | analysis.py | 2d | 🔲 |
| 17 | Confianza calibrada por campo | mock.py | 1d | 🔲 |
| 18 | Duplicados (hash de texto, email idéntico) | dedup.py | 1d | 🔲 |

### Lo que NO se implementará (fuera de scope demo)
- OCR para PDFs escaneados (requiere tesseract, complejidad alta).
- Detección de tablas complejas (requiere pdfplumber).
- Interpretación de layouts creativos/infografías (requiere visión).
- Entrenamiento de modelos (fuera de scope).

### Recomendación inmediata
Empezar por **P0 #1 (clustering de columnas)** y **#6 (fechas)**. Son los dos que más impactan la calidad de extracción en CVs reales, y son factibles con heurísticas puras (sin LLM).
