# Plan de mejora UX/UI del Panel (Dashboard y workspace)

Estado: **propuesta para implementar** (no implementado todavía).
Alcance: usabilidad del panel, legibilidad, accesibilidad visual y ubicación de componentes.
Restricción principal: **mantener la paleta de colores actual** (`apps/web/src/styles/tokens.css`). Solo se permite agregar tonos derivados (hover/focus) sin cambiar los colores base.

---

## 1. Objetivo

Que el panel sea **intuitivo para alguien nuevo** que entra por primera vez y quiere probar la demo rápido:

- Entender **qué hace cada módulo** y **en qué orden** usarlo, sin adivinar.
- Saber **qué escribir en cada campo** (ayuda contextual y ejemplos).
- Leer todo **cómodamente**, incluidas personas con visión reducida (WCAG 2.2 AA, mínimo 12px, ideal 14–16px).
- Encontrar las acciones principales **rápido** y con **contraste claro** en hover/active.

---

## 2. Principios de diseño (guía para todas las tareas)

1. **Paleta intacta.** Reusar tokens `--color-*`. Prohibido introducir colores nuevos de marca. Se permiten derivados de hover (`--color-accent-soft`, `--color-surface-hover`) y `--color-border-strong`.
2. **Tamaños mínimos legibles.**
   - Cuerpo de texto: **16px** (`text-base`).
   - Texto secundario: **14px** (`text-sm`), nunca por debajo.
   - Etiquetas/captions: **12px** (`text-xs`) como piso absoluto. **Eliminar `text-[11px]` y `text-[13px]`** para texto informativo (solo se admite `13px` en kickers de sección si el contraste y el peso lo compensan).
   - Interlineado mínimo `1.5` en párrafos descriptivos (`leading-relaxed` ya usado).
3. **Peso tipográfico.** Texto `text-text-muted` nunca por debajo de `font-normal` (400). No usar grises finos como único diferenciador; sumar peso o color cuando sea pequeño.
4. **Contraste AA.** Texto normal ≥ 4.5:1, texto grande (≥18.66px bold o ≥24px) ≥ 3:1. `--color-text-muted: #4B5563` sobre `#ffffff` ≈ 7:1 (OK). El problema real es **tamaño y peso**, no el tono.
5. **Hover con contraste.** Todo estado `hover` debe mantener legibilidad del contenido interno (regla: si cambia el fondo a `surface-muted`, el texto interno pasa a `text-text`, no queda en `text-muted` sobre fondo gris).
6. **Foco visible.** Mantener el anillo actual (`:focus-visible` 3px, `outline-offset: 2px`). No eliminarlo en componentes nuevos.
7. **Objetivo táctil ≥ 44×44px** en acciones primarias (botones del hero, toggles, menú).
8. **Modo demo claro.** Marcar visualmente el entorno sintético y ofrecer un “quick start”.
9. **Mobile-first.** Todo cambio debe respetar `sm:` / `md:` / `lg:`; nada de anchos fijos que rompan en 320px.
10. **Sin jerga.** Cada campo con `label` + `helper text` en lenguaje de reclutamiento real.

---

## 3. Mapa de componentes y archivos afectados

| Zona | Archivo | Líneas aprox. |
|---|---|---|
| Hero del panel + CTA | `apps/web/src/app/dashboard/page.tsx` | 269–293 |
| KPIs indicadores | `apps/web/src/app/dashboard/page.tsx` | 295–315 |
| Card “Primeros pasos” | `apps/web/src/app/dashboard/page.tsx` | 317–349 |
| Card “Núcleo de selección” (módulos) | `apps/web/src/app/dashboard/page.tsx` | 358–385 |
| Form crear organización (campos) | `apps/web/src/app/dashboard/page.tsx` | 207–241 |
| Header (logo, “WORKSPACE”, breadcrumb) | `apps/web/src/components/WorkspaceShell.tsx` | 172–206 |
| Barra de utilidades (org, idioma, menú) | `apps/web/src/components/WorkspaceShell.tsx` | 208–336 |
| Sidebar navegación | `apps/web/src/components/WorkspaceShell.tsx` | 341–364 |
| Columna de contenido (ancho/padding) | `apps/web/src/components/WorkspaceShell.tsx` | 340, 366 |
| Toggle de idioma | `apps/web/src/lib/i18n.tsx` (`LocaleToggle`) | ~1769 |
| Analítica (textos) | `apps/web/src/app/analytics/page.tsx` | 173–330 |
| Integraciones (ancho) | `apps/web/src/components/IntegrationsPanel.tsx` | 1–60+ |
| Tokens de color | `apps/web/src/styles/tokens.css` | 1–48 |

---

## 4. Diagnóstico por hallazgo (comentarios del panel)

Cada hallazgo corresponde a un comentario hecho sobre la UI en vivo.

### H1 — “Núcleo de selección” queda abajo: subirlo a la vista
- **Dónde:** `dashboard/page.tsx:358-385` (card de módulos) está al final, después de Organización y Miembros.
- **Problema:** es la sección que más orienta al usuario nuevo y queda fuera del primer scroll.
- **Propuesta:**
  1. Mover la card de módulos **arriba**, justo después de los KPIs (después de línea 315) y antes de “Primeros pasos”.
  2. Convertirla en la pieza central: título visible `text-xl font-semibold` y subtítulo `text-sm`.
  3. Mantener antonces “Primeros pasos”, luego Organización y Miembros.
- **Aceptación:** al abrir `/dashboard` sin scroll, se ven hero + KPIs + inicio de la grilla de módulos.

### H2 — Hover de los botones de módulo no contrasta con el texto interno
- **Dónde:** `dashboard/page.tsx:371-379`. Button `variant="outline"` + inner label (`text-sm font-semibold`) y detalle (`text-xs ... text-text-muted group-hover:text-text`).
- **Problema:** al hacer hover el fondo pasa a `surface-muted` (#f3f5f7) y el detalle queda casi del mismo tono; sensación de “texto que desaparece”.
- **Propuesta:**
  - En hover: fondo `bg-surface` + borde `border-accent` + sombra suave; label y detalle suben a `text-text`.
  - Alternativa (mejor contraste): fondo `bg-accent-soft` (nuevo token, ver §5) + borde `border-accent`.
  - Asegurar `focus-visible` con el anillo actual.
  - Subir el detalle a `text-sm` (hoy `text-xs`).
- **Aceptación:** en hover, el detalle mantiene ≥ 4.5:1 contra el fondo; no se atenúa.

### H3 — El botón de idioma (EN) queda mal entre botones de otro estilo
- **Dónde:** `WorkspaceShell.tsx:265` `<LocaleToggle />` entre el selector de organización y `CommandMenu`.
- **Problema:** rompe el grupo de acciones (org / menú de cuenta) por tener estilo distinto (botón borde fino `px-2 py-1 text-xs`).
- **Propuesta (elegir una):**
  - **A (recomendada):** mover `LocaleToggle` dentro del **menú de cuenta** (`#workspace-user-menu`), como opción “Idioma”.
  - **B:** llevarlo al **footer** junto a enlaces legales.
  - **C:** dejarlo en el header pero aislado a la derecha con un divisor vertical `<span className="h-6 w-px bg-border-subtle" aria-hidden />` y separado del cluster de org/menú.
  - En cualquier caso: tamaño táctil ≥ 32px alto y `aria-label` claro (`locale.toEn` / `locale.toEs` ya existen).
- **Aceptación:** el toggle no rompe el ritmo visual del cluster de acciones; sigue accesible por teclado.

### H4 — “WORKSPACE” con letra muy fina / lectura pobre
- **Dónde:** `WorkspaceShell.tsx:192-194`: `text-[11px] uppercase tracking-widest text-text-muted`.
- **Problema:** 11px, tracking ancho y gris = ilegible para visión reducida.
- **Propuesta:** `text-xs` (12px) mínimo, `font-medium`, `tracking-wide` (no `widest`), y color `text-text` o `text-text-muted` con peso medio. Opcional: reemplazar por un chip/badge “Demo” o quitar en mobile (ya `hidden sm:inline`).
- **Aceptación:** a 200% de zoom se lee sin esfuerzo; contraste ≥ 4.5:1.

### H5 — Contenedores de Integraciones demasiado angostos
- **Dónde:** `WorkspaceShell.tsx:340` (`max-w-6xl`) + `:366` (`px-8 md:px-12`) estrechan la columna de contenido.
- **Problema:** tablas y paneles densos (Integraciones) comprimen columnas y fuerzan scroll horizontal.
- **Propuesta:**
  - Subir el contenedor global a `max-w-7xl`.
  - Reducir padding fijo: `px-4 sm:px-6 lg:px-8` (reemplaza `px-8 md:px-12`).
  - Para páginas de datos (Integraciones, Analítica, Pipeline), permitir ancho completo dentro del nuevo `max-w-7xl`.
  - Mantener `min-w-0` y `overflow-x-auto` en tablas (ya presente en analytics).
- **Aceptación:** en desktop 1440px la tabla de Integraciones no fuerza scroll horizontal; en 375px sigue siendo responsive sin desbordes.

### H6 — Textos de la navegación lateral con color ilegible
- **Dónde:** `WorkspaceShell.tsx:353-357`: `text-text-muted ... hover:text-text`.
- **Problema:** gris sobre blanco con 14px se siente débil; el ítem activo no se distingue.
- **Propuesta:**
  - Item por defecto: `text-text` + `font-medium`, `text-sm`.
  - Hover: `hover:bg-surface-muted` + `hover:text-accent`.
  - Estado activo (según ruta/section): fondo `bg-accent-soft`, texto `text-accent`, `font-semibold`, `aria-current="page"`.
  - Aumentar área táctil: `px-3 py-2.5`.
- **Aceptación:** ítem activo claramente distinguible; contraste ≥ 4.5:1 en todos los estados.

### H7 — Analítica: agrandar textos del contenedor
- **Dónde:** `analytics/page.tsx` usa `text-xs` en captions/cards (líneas 178, 180, 236, 326) y `text-sm` en intro (194).
- **Problema:** métricas y definiciones muy chicas para lectura cómoda.
- **Propuesta:**
  - Intro: `text-base`.
  - Nombre de indicador: `text-sm font-semibold`.
  - Valor de indicador: `text-2xl` (de `text-xl`).
  - “Estimado/Dato real”: `text-sm` (de `text-xs`).
  - Tabla: encabezados `text-sm font-semibold`, celdas `text-sm`, nombre de etapa `text-sm`.
  - Definiciones: término `text-sm`, descripción `text-sm text-text-muted`.
  - “Generado: …”: `text-sm`.
- **Aceptación:** ningún texto informativo de Analítica por debajo de 14px salvo captions admitidos (≥12px).

---

## 5. Tokens a agregar (sin cambiar la paleta)

En `apps/web/src/styles/tokens.css` agregar solo derivados:

```css
--color-accent-soft: #eaf1fb;      /* hover/selección sobre acento #0b5cad */
--color-surface-hover: #eef1f5;    /* hover neutro más marcado que surface-muted */
--color-border-strong: #5b6673;    /* bordes de inputs/cards que hoy usan #7a8794 */
```

Mapear en `tailwind` (si se referencian como clases) a `bg-accent-soft`, `bg-surface-hover`, `border-border-strong`. Si el proyecto ya expone tokens vía Tailwind config, seguir el mismo patrón existente.

> Nota: `--color-border: #7a8794` se mantiene. `--color-accent-soft` es un tinte del mismo azul, no un color nuevo de marca.

---

## 6. Plan de implementación por fases

### Fase 0 — Tokens y tipografía (base)
- [x] Agregar tokens de §5.
- [x] Auditar clases `text-[11px]`, `text-[13px]` y `text-xs` en texto informativo; subir a `text-sm`/`text-base`. (Eyebrows `[11px]/[13px]` → `text-xs`; cuerpo informativo ya en `text-sm`/`text-base`.)
- [x] Unificar `font-medium` mínimo en textos muted pequeños.

### Fase 1 — Dashboard (impacto alto)
- [x] **H1:** reordenar cards (módulos arriba). `dashboard/page.tsx`.
- [x] **H2:** hover de módulos con `bg-accent-soft` + `border-accent` + texto `text-text`.
- [x] “Primeros pasos”: estados de completado reales (no `○` fijo) y links visibles.
- [x] Hero: un solo CTA primario dominante; secundario `outline`. Ya existe; verificar jerarquía. (Verificado: "Nueva vacante" primario + "Ver candidatos" outline.)
- [x] Ayuda contextual en crear organización: helper text bajo “Nombre” (ej. *“Cómo verá tu equipo la organización”*) y bajo “Identificador” (ej. *“Solo minúsculas, números y guiones. Ej: talentos-demo”*). `dashboard/page.tsx:212-229`.

### Fase 2 — Shell / navegación
- [x] **H4:** “WORKSPACE” legible.
- [x] **H6:** sidebar con estado activo y contraste.
- [x] **H3:** reubicar `LocaleToggle`.
- [x] **H5:** ensanchar contenedor (`max-w-7xl`, padding progresivo).
- [x] Cluster de utilidades: agrupar org + cuenta; separar idioma con divisor o mover al menú. (LocaleToggle movido junto al logo con divisor.)

### Fase 3 — Páginas de datos
- [x] **H7:** Analítica con tipografía mayor.
- [x] Integraciones: aprovechar el nuevo ancho; tablas sin scroll horizontal en desktop. (Table ya envuelve en `overflow-x-auto`; en `max-w-7xl` caben sin scroll en desktop.)
- [x] Estados vacíos con CTA explicativa por módulo. Hecho: Vacantes, Candidatos, Pipeline, Entrevistas, Evaluación, Automatizaciones, Agentes, Integraciones, Analítica (Documentos no tiene lista, solo upload).

### Fase 4 — Onboarding nuevo usuario
- [x] Banner “¿Primera vez?” con 3 pasos: crear organización → publicar vacante → agregar candidatos, con links directos.
- [x] Tour/quick-start opcional (no obligatorio) usando `CommandMenu` existente o un panel lateral. (Panel lateral "Guía rápida" desde el hero del Panel con 7 pasos ligados a módulos.)
- [x] Definiciones de métricas visibles y en tamaño legible (reusar `definitions` de Analítica). (Sección "Definiciones" con `text-sm`.)
- [x] Marcadores “Demo limitada” visibles donde aplique (ya existe en asistente).

---

## 7. Especificación de tipografía (referencia rápida)

| Rol | Clase Tailwind | Tamaño |
|---|---|---|
| Título de página (H1) | `text-2xl sm:text-3xl font-semibold tracking-tight` | 24–30px |
| Título de sección (H2) | `text-lg sm:text-xl font-semibold` | 18–20px |
| Cuerpo | `text-base leading-relaxed` | 16px |
| Texto secundario | `text-sm text-text-muted` | 14px |
| Caption/label | `text-xs font-medium` | 12px (piso) |
| Kicker de sección | `text-xs font-semibold uppercase tracking-wide text-accent` | 12px |
| Valor KPI | `text-2xl sm:text-3xl font-semibold tracking-tight` | 24–30px |

Reglas:
- `tracking-widest` **solo** en kickers muy cortos y ≥12px; para “WORKSPACE” usar `tracking-wide`.
- Nunca gris `text-text-muted` con `text-xs` + `font-normal` como única señal.

---

## 8. Checklist de accesibilidad (WCAG 2.2 AA)

- [ ] Contraste texto ≥ 4.5:1 (normal) y ≥ 3:1 (grande). Verificar con axe/DevTools.
- [ ] Zoom 200% sin pérdida de contenido ni scroll horizontal en móvil.
- [ ] Foco visible en todos los interactivos (anillo 3px actual).
- [ ] Objetivo táctil ≥ 44×44px en acciones primarias.
- [ ] `aria-current="page"` en navegación activa.
- [ ] `aria-label` en botones de icono (idioma, menú).
- [ ] Estados hover/focus/active con contraste interno.
- [ ] `prefers-reduced-motion` respetado (ya en `globals.css`).
- [ ] Sin texto < 12px informativo.

---

## 9. Criterios de aceptación globales

1. Un usuario nuevo entiende el recorrido sin preguntar: hero + KPIs + módulos visibles al abrir `/dashboard`.
2. Todos los módulos tienen descripción legible y hover con contraste.
3. Ningún texto informativo por debajo de 14px (captions 12px piso).
4. “WORKSPACE” y navegación legibles a 200% de zoom.
5. Integraciones y Analítica usan el ancho disponible sin scroll horizontal en desktop.
6. Paleta visual intacta (solo derivados de acento neutro).
7. `hero-talentos.jpg` (u otra imagen) sigue sirviendo y el panel carga sin 404.

---

## 10. Verificación técnica (obligatoria antes de cerrar)

```powershell
cd apps/web
npx tsc --noEmit
npm run lint
npm test -- --run
```

Manual:
- `http://localhost:3000/dashboard` → orden de cards, hover de módulos, textos.
- `http://localhost:3000/integrations` → ancho de tablas en 375 / 768 / 1440 px.
- `http://localhost:3000/analytics` → tamaños de texto.
- Zoom 200% + axe (DevTools) → sin violaciones AA introducidas.

---

## 11. Fuera de alcance

- Cambiar la paleta de marca o tokens base de color.
- Rediseño de lógica de negocio, endpoints o contratos backend.
- Nuevas pantallas fuera de las existentes.
- Reemplazar el sistema de componentes shadcn.

---

## 12. Riesgos

- **Aumentar tamaños** puede desbordar layouts de tablas: mitigar con `overflow-x-auto` y `min-w-0` (ya usados).
- **Reordenar dashboard** puede afectar tests de componentes que buscan secciones por orden: revisar `apps/web/src/**/*.test.tsx`.
- **Mover LocaleToggle** puede romper tests/aria: actualizar referencias y `aria-label`.
- **Nuevos tokens** deben mapearse en Tailwind si se usan como clases utilitarias; verificar build.

---

## 13. Prioridad sugerida

| Prioridad | Item | Motivo |
|---|---|---|
| P0 | H2 (hover módulos), H4 (WORKSPACE), H6 (sidebar), H7 (analítica) | Legibilidad y contraste directos. |
| P0 | Fase 0 tokens + tipografía | Base de todo. |
| P1 | H1 (reordenar), H5 (ancho), H3 (idioma) | Orientación y layout. |
| P1 | Fase 4 onboarding/quick-start y empty states | Vale para demo. |
| P2 | Tour guiado, pulido de microcopy | Mejora incremental. |
