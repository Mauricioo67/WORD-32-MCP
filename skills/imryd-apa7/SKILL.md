---
name: imryd-apa7
description: Use when the user asks to elaborate una investigación documental en formato IMRyD (Introducción, Métodos, Resultados y Discusión) con normas APA 7 en Word — incluye portada, número de página, tablas APA, referencias con sangría francesa y exportación a DOCX/PDF. También para trabajos académicos UPDS, revisiones documentales breves o documentos que citen "formato IMRyD" o "guía metodológica".
---

# Investigación Documental IMRyD + APA 7 en Word

Elabora el documento completo usando las herramientas del MCP `word-mcp`. El documento queda construido y formateado en pantalla, y se guarda en `.docx` y `.pdf`.

## Especificación de formato (valores exactos para el MCP)

| Requisito APA 7 / guía | Valor para las herramientas |
|---|---|
| Márgenes 2,5 cm | `page_setup` con marginTop/Bottom/Left/Right = **70.9** (puntos) |
| Fuente | Times New Roman 12 pt (o Arial 12 si el docente lo pide) |
| Interlineado | **doble** (acepta 1.5 si el docente lo indica) |
| Número de página | arriba a la derecha → `header_page_number` |
| Sangría primera línea (cuerpo) | `firstLineIndent` = **36** (puntos = 1,27 cm) |
| Sangría francesa (referencias) | `leftIndent` = **36** y `firstLineIndent` = **-36** |
| Alineación | izquierda (APA 7: NO justificar) |
| Extensión | máximo 8–10 páginas incluyendo portada y referencias |

## Estructura obligatoria del documento

1. **Portada** — título, integrantes, materia, docente, fecha
2. **Introducción** (1–1,5 págs.)
3. **Métodos** (½–1 pág.)
4. **Resultados** (2–3 págs., con subtítulos)
5. **Discusión** (1–1,5 págs., incluye conclusiones)
6. **Referencias** (APA 7, orden alfabético)

Verifica la estructura al final con `document_outline`: debe devolver los encabezados de nivel 1 del IMRyD en orden y con su página.

## Flujo de trabajo con el MCP

### Fase 1 — Preparar el documento

Ojo: desactiva primero el corrector automático, o puede alterar las citas, comillas y años al escribir.

```
autocorrect_set { enable: false }
word_launch { visible: true }
document_create
page_setup { orientation: "portrait", marginTop: 70.9, marginBottom: 70.9, marginLeft: 70.9, marginRight: 70.9 }
header_page_number
style_modify { style: "Normal", font: { name: "Times New Roman", size: 12 }, paragraph: { alignment: "left", lineSpacing: "double", spaceBefore: 0, spaceAfter: 0 } }
```

Cuando el documento tenga muchas secciones, agrupa las operaciones en una sola llamada con `document_batch`:

```
document_batch {
  atomic: true,          // un solo undo revierte todo el lote
  stopOnError: true,
  operations: [
    { command: "insert_formatted_paragraph", args: { text: "Introducción", style: "Heading 1", bold: true, alignment: "center", firstLineIndent: 0 } },
    { command: "insert_formatted_paragraph", args: { text: "<primer párrafo>", firstLineIndent: 36 } }
  ]
}
```

Usa `dryRun: true` para validar un lote largo antes de ejecutarlo, y `document_snapshot` antes de cualquier restructuración grande.

### Fase 2 — Portada

Todo centrado y en negrita donde corresponda (una llamada por línea):

```
insert_formatted_paragraph { text: "<TÍTULO DEL TRABAJO>", bold: true, alignment: "center", firstLineIndent: 0 }
insert_formatted_paragraph { text: "", firstLineIndent: 0 }              // línea en blanco
insert_formatted_paragraph { text: "<Nombre del estudiante>", alignment: "center", firstLineIndent: 0 }
insert_formatted_paragraph { text: "<Universidad / materia>", alignment: "center", firstLineIndent: 0 }
insert_formatted_paragraph { text: "<Docente: Msc. ...>", alignment: "center", firstLineIndent: 0 }
insert_formatted_paragraph { text: "<Ciudad, fecha>", alignment: "center", firstLineIndent: 0 }
insert_page_break
```

### Fase 3 — Secciones IMRyD

Cada sección: **encabezado nivel 1** (centrado, negrita, TNR 12) + párrafos con sangría de primera línea 36.

```
insert_formatted_paragraph { text: "Introducción", bold: true, alignment: "center", firstLineIndent: 0 }
insert_formatted_paragraph { text: "<párrafo>", firstLineIndent: 36 }
```

Subtítulos en Resultados/Discusión = nivel 2 (izquierda, negrita):

```
insert_formatted_paragraph { text: "3.1. Consecuencias del bullying", bold: true, alignment: "left", firstLineIndent: 0 }
```

**Contenido obligatorio por sección** (redactar con citas APA 7):

- **Introducción**: propósito y objetivos; encuadre del problema; justificación (contexto boliviano/latinoamericano); huecos de conocimiento; antecedentes clave; pregunta u objetivo general explícito al final; definición de conceptos clave si aplica.
- **Métodos**: tipo documental; diseño de búsqueda; bases de datos (Google Scholar, SciELO, Redalyc, PubMed, Scopus); criterios de inclusión/exclusión — artículos 2021–2026, español/inglés, revisados por pares; procedimiento de cribado; matriz documental con categorías de análisis; número final de artículos.
- **Resultados**: SOLO descripción objetiva de hallazgos (sin interpretar); organizado por subtítulos temáticos; cada afirmación con su cita (Autor, año); tablas si sintetizan mejor la información.
- **Discusión**: interpretación de resultados; comparación entre artículos revisados; limitaciones del estudio; aplicabilidad en el contexto boliviano; implicaciones para el psicopedagogo/docente; conclusiones finales.
- **Referencias**: una entrada por fuente, orden alfabético, formato APA 7 completo con DOI.

### Fase 4 — Tablas en formato APA

```
insert_formatted_paragraph { text: "<Título descriptivo de la tabla>", italic: true, alignment: "left", firstLineIndent: 0 }
table_insert { rows: N, cols: M }
table_set_cell { row: 1, col: 1, text: "<Encabezado>" }   // repetir por celda
table_apa_format
caption_insert { label: "Tabla", text: "<Título descriptivo>" }
cursor_after_last_table
```

`table_apa_format` aplica automáticamente: solo líneas horizontales, encabezado centrado en negrita, Times New Roman 12.
`caption_insert` genera el epígrafe numerado ("Tabla 1"), que después puedes referenciar con `cross_reference_insert`.

### Fase 4b — Referenciar tablas y figuras desde el texto

```
insert_formatted_paragraph { text: "Como se observa en la Tabla ", firstLineIndent: 36 }
cross_reference_insert { mode: "reference", target: "<mismo título del epígrafe>" }
insert_formatted_paragraph { text: "y en la página ", firstLineIndent: 0 }
cross_reference_insert { mode: "page", target: "<mismo título del epígrafe>" }
```

- `mode`: `reference` (solo "Tabla 1"), `page` (número de página), `text` (epígrafe completo).
- Si el resultado trae `fieldError: true`, Word no resolvió la referencia: revisa que `target` coincida con el texto del epígrafe.
- Para listar qué se puede referenciar: `cross_reference_list`.

### Fase 5 — Referencias (sangría francesa)

```
insert_formatted_paragraph { text: "Referencias", bold: true, alignment: "center", firstLineIndent: 0 }
insert_formatted_paragraph { text: "<Referencia completa APA 7>", leftIndent: 36, firstLineIndent: -36 }
```

Formato de referencia de artículo: `Apellido, N. N., y Apellido, N. N. (año). Título del artículo. *Revista*, *volumen*(número), páginas. https://doi.org/...`

### Fase 6 — Verificar y guardar

```
document_info          // verificar páginas (8–10) y palabras
document_outline       // confirmar que los encabezados IMRyD están en orden
find_all { find: "(Chávez Moya et al., 2026)" }   // confirmar que toda cita tiene referencia
spell_check            // revisar ortografía antes de entregar
field_update_all       // actualizar índice de contenidos y números de página
document_save { path: "C:\\ruta\\<titulo>.docx" }
document_save { path: "C:\\ruta\\<titulo>.pdf", timeoutMs: 300000 }
document_inspect       // limpiar metadatos personales del archivo final
autocorrect_set { enable: true }   // restaurar el corrector del usuario
```

### Fase 7 (opcional) — Notas al pie y citas gestionadas por Word

```
footnote_insert { text: "Citado de Caicedo y Fernández (2022)." }
footnote_list

# Registrar una fuente y citarla automáticamente
source_add { tag: "Chi26", xml: "<b:Source xmlns:b=\"...\"><b:Tag>Chi26</b:Tag>...</b:Source>" }
citation_insert { tag: "Chi26" }
bibliography_insert { style: "APA" }
```

### Fase 8 (opcional) — Gráficos de resultados

```
chart_insert {
  type: "column",
  title: "Prevalencia del bullying por modalidad",
  categories: ["Tradicional", "Ciberbullying"],
  series: [{ name: "Porcentaje", values: [25, 14] }]
}
alt_text_set { text: "Gráfico de barras: 25 % bullying tradicional, 14 % ciberbullying" }
caption_insert { label: "Figura", text: "Prevalencia del bullying por modalidad" }
```

## Reglas de citación APA 7 (aplicar en todo el texto)

- Cita parentética: `(Chávez Moya et al., 2026)` — narrativa: `Chávez Moya et al. (2026)`.
- Tres o más autores: **et al. desde la primera cita**. Dos autores: siempre ambos (`Caicedo & Fernández, 2022` en parentética; `Caicedo y Fernández (2022)` en narrativa).
- **Solo artículos científicos de los últimos 5 años** (2021–2026), revisados por pares. Prohibido: blogs, Wikipedia, páginas no académicas.
- Cada cita en el texto debe tener su referencia, y viceversa (verifica con `find_all`).
- En Resultados NO interpretar: solo describir lo que dicen los artículos.

## Checklist de verificación antes de entregar

| Verificación | Herramienta |
|---|---|
| Páginas entre 8 y 10 | `document_info` |
| Encabezados IMRyD en orden | `document_outline` |
| Sangría y espaciado correctos | `paragraph_list` |
| Toda cita tiene referencia | `find_all` sobre cada `(Autor, año)` |
| Sin errores ortográficos | `spell_check` |
| Índice y páginas actualizados | `field_update_all` |
| Imágenes con texto alternativo | `image_list` → `alt_text_set` |
| Metadatos personales borrados | `document_inspect` |
| Referencias cruzadas sin errores | `cross_reference_list` → comprobar `fieldError` en cada `cross_reference_insert` |
| Ningún "¡Error!" de campo en el texto | `document_get_text` |
| Archivos .docx y .pdf generados | `document_save` |
| Lenguaje accesible | `readability_stats` (nivel de lectura estimado) |

## Notas técnicas importantes

- Después de `insert_formatted_paragraph` el cursor queda en el párrafo vacío SIGUIENTE. Si necesitas verificar el formato aplicado: `selection_move { direction: "up", unit: "paragraph", count: 1 }` y luego `paragraph_get`.
- Los valores de sangría y márgenes van en **puntos**: 1 cm = 28.35 pt (2,5 cm ≈ 70.9; 1,27 cm = 36).
- Fórmulas y cifras: `selection_font { subscript: true }` para H₂O y `{ superscript: true }` para x².
- Evita que un título quede solo al final de página: tras crear un encabezado, `selection_paragraph { keepNext: true, widowControl: true }`.
- `style_apply`/`style_modify` resuelven nombres de estilo en el idioma local de Word (español: "Título 1" etc.) — no es necesario traducir.
- `document_list` devuelve el **array de documentos directamente** (no envuelto en una propiedad).
- Con varios documentos abiertos, `document_activate { name: "..." }` cambia el documento activo; el resto de herramientas opera sobre el activo.
- Si Word ya está abierto con otros documentos, NO llames a `kill_word` ni `word_quit`: usa solo `document_close { save: true }` al terminar si corresponde.
- Al terminar SIEMPRE exporta ambos formatos (.docx y .pdf) — la guía exige entrega en PDF y/o Word.
- `chart_insert` abre Excel brevemente para escribir los datos del gráfico; es normal que parpadee Excel unos segundos.
- Usa `document_batch` para escribir secciones completas de una vez: es mucho más rápido que encadenar 50 llamadas y evita estados intermedios inconsistentes.
- Para documentos largos, `document_open` y `document_save` aceptan `timeoutMs` (por ejemplo `300000`) si tardan más que el tiempo de espera por defecto.
