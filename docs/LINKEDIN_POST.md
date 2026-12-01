# TalentOS — post para LinkedIn

> Copiar desde **Versión recomendada**. Reemplazar `[link al repo o demo]` cuando exista. No incluir credenciales de la demo en la publicación.

## Versión recomendada

Hace un tiempo que vengo construyendo **TalentOS**: una plataforma de reclutamiento B2B pensada para reducir laburo repetitivo sin sacarle el criterio a las personas.

El problema que quería resolver es concreto: los equipos de selección pierden tiempo ordenando CVs, levantando evidencia, escribiendo guías de entrevista y defendiendo decisiones que después nadie puede reconstruir. Y cuando se mete IA, muchas veces pasa lo peor: respuestas elegantes, pero sin evidencia verificable ni control humano.

TalentOS busca lo contrario:

- Vacantes, candidatos y aplicaciones con autorización por organización y auditoría.
- Lectura de documentos y extracción de evidencia con revisión humana.
- Matching que explica por qué un requisito se cumple o no, sin score automático ni descarte automático.
- Guías de entrevista alineadas a requisitos, con políticas anti-discriminación.
- Automatizaciones deterministas: borradores y tareas, nunca acciones externas sin aprobación.
- Asistente que responde con citas verificables y acciones confirmadas por el usuario.
- Modo demo con datos sintéticos y aviso explícito cuando no hay modelo real cargado.
- Proveedor LLM local con `qwen3:4b` como opción, sin pesos ni datasets en el repositorio.

La decisión de diseño más importante: **el backend manda**. Permisos, estados y reglas de negocio son código determinista; la IA propone, nunca decide. Si hay algo sensible, hay aprobación humana.

Hoy puedo mostrar una versión local con foco en valor, no en humo: CI en verde, 588 tests de backend, 131 tests de frontend y recorridos E2E cubiertos. Todavía no es un lanzamiento público; es una demo construida con disciplina de producto, seguridad y trazabilidad.

Si trabajás en RRHH, Talent Acquisition o producto y te interesa ver cómo está resuelto, escribime o comentá **“demo”**. Estoy abriendo el proyecto para mostrarlo y recibir feedback concreto.

#Reclutamiento #HRTech #Producto #Software #IA #OpenSource

## Primer comentario (opcional)

Dejo el acceso acá: `[link al repo o demo]`. Si me contás tu rol y qué parte del proceso de selección te interesa, te muestro el recorrido más relevante.

## Carrusel sugerido

1. **Portada:** `TalentOS — Reclutamiento con evidencia, no con promesas.`
2. **Dolor:** `CVs, entrevistas y decisiones sin trazabilidad.` + `El problema no es falta de IA: es falta de evidencia y control.`
3. **Valor:** `Documento → evidencia → matching → entrevista → decisión humana.`
4. **Confianza:** `IA que propone. Personas que deciden. Backend que autoriza.`
5. **Prueba:** `588 tests backend · 131 tests frontend · E2E · CI verde · demo sintética.`
6. **Cierre:** `Comentá “demo” si querés verlo.`

## Notas antes de publicar

- Usar una captura real del panel del asistente o del dashboard; evitar inventar métricas de negocio.
- No publicar correos, contraseñas ni tokens de la demo.
- Si no hay link público, dejar el CTA por mensaje y completar el link después.
