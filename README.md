# Word MCP Server 🤖📄

Servidor **MCP (Model Context Protocol)** para controlar **Microsoft Word en Windows** desde cualquier cliente MCP (Claude Desktop, Cursor, VS Code, etc.).

Manipula el **entorno completo de Word en pantalla**: abre Word, crea/abre/edita documentos, escribe texto, aplica formato (fuentes, estilos, párrafos), inserta tablas, imágenes, encabezados, navega por páginas, desplaza la vista, controla la ventana (maximizar/minimizar) y exporta a PDF — todo a través de COM (PowerShell).

## Requisitos

- **Windows** (el server usa COM de Microsoft Word)
- **Microsoft Word instalado** (funciona con Office 16 Click-to-Run, probado con Word en español)
- **Node.js ≥ 20**

> **Arquitectura (importante).** Word solo expone su COM a procesos de su misma
> arquitectura. El servidor detecta si Word es de 32 o 64 bits leyendo la cabecera PE
> de `WINWORD.EXE` y lanza el PowerShell correspondiente (`SysWOW64` para 32 bits,
> `System32` para 64). Si Word es de 32 bits y se usa PowerShell de 64, el fallo es
> `TYPE_E_CANTLOADLIBRARY (0x80029C4A)` y Word parece "no existir". Ver `docs/SESSION_HANDOFF.md`.

## Estructura del proyecto

Arquitectura por capas (dominio / aplicación / infraestructura). El detalle y el
mapeo a SOLID están en [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md).

```
word-mcp/
├─ src/
│  ├─ dominio/           errores, catálogo de comandos, formato de respuesta
│  ├─ aplicacion/        puerto de Word, registro de herramientas, caso de uso
│  ├─ infraestructura/   resolvedor, puente PowerShell, adaptador MCP, composición
│  ├─ herramientas/      129 herramientas declaradas por dominio
│  └─ servidor.js        punto de entrada (transporte stdio)
├─ powershell/
│  ├─ word_server.ps1    despachador JSON (49 líneas, 100% ASCII)
│  └─ modulos/           un archivo por dominio + constantes y utilidades
├─ config/
│  └─ deteccion-word.json  CLSID y rutas de WINWORD.EXE: fuente única que
│                          leen Node y PowerShell (no duplicar en .ps1)
├─ test/                 unitarias (sin Word) e integración (con Word)
├─ scripts/              diagnóstico del entorno (Word, ASCII del .ps1)
├─ docs/                 arquitectura, handoff y notas de sesión
├─ archive/              material de trabajo antiguo, conservado por referencia
├─ test-output/          DOCX/PDF generados por las pruebas (no versionado)
├─ mcp-config.example.json
└─ package.json
```

## Pruebas

```bash
npm run test:unitarios   # dominio, registro, caso de uso, adaptador y puente con dobles
npm run test:cobertura   # lo anterior con cobertura (node:test, sin dependencias extra)
npm test                 # flujo completo en Word (abre Word, crea y guarda DOCX+PDF)
npm run test:bridge      # puente directo sin capa MCP
npm run test:resilience  # arquitectura 32/64 + recuperación tras matar el proceso
npm run test:e2e         # handshake MCP por stdio y llamadas reales
npm run test:entornos    # Word de 64 bits y equipo sin Word (contra el código real)
npm run test:academic    # herramientas académicas (APA, IMRyD, tipografía)
npm run diagnose         # estado de Word, COM y arquitectura en este equipo
npm run lint             # ESLint: errores y código muerto en src, test y scripts
npm run check:ascii      # verifica que los .ps1 sigan siendo 100% ASCII
```

## Instalación

```bash
cd word-mcp
npm install
```

## Uso

Iniciar el servidor (conexión stdio, para cualquier cliente MCP):

```bash
node src/servidor.js
```

La instancia de Word **persiste entre llamadas**: el documento que crees queda abierto en pantalla hasta que llames a `word_quit`.

## Configuración en clientes MCP

Ruta del servidor (ajústala a tu equipo):

```
C:\Users\HP\Downloads\mcp\word-mcp\src\servidor.js
```

### Claude Desktop

Edita `%APPDATA%\Claude\claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "word": {
      "command": "node",
      "args": ["C:\\Users\\HP\\Downloads\\mcp\\word-mcp\\src\\servidor.js"]
    }
  }
}
```

### Cursor

Añade en *Settings → MCP → Add new MCP server* (tipo `command`):

- Command: `node`
- Args: `C:\Users\HP\Downloads\mcp\word-mcp\src\servidor.js`

### VS Code / Copilot / Otros clientes

Cualquier cliente MCP con soporte de servidores stdio acepta:

```json
{
  "mcpServers": {
    "word": {
      "command": "node",
      "args": ["C:\\Users\\HP\\Downloads\\mcp\\word-mcp\\src\\servidor.js"]
    }
  }
}
```

**Rutas de archivo**: cualquier `path` relativo (`informe.docx`, `salidas/informe.docx`) se resuelve contra el directorio desde donde se arrancó el servidor MCP —es decir, la carpeta desde la que trabaja el agente que lo invoca—, no contra la carpeta por defecto de Word. `document_create` sin ruta crea `Documento1.docx`, `Documento2.docx`… en esa misma carpeta; con ruta crea las carpetas intermedias que hagan falta.

## Herramientas disponibles (129)

### Ventana y aplicación
| Herramienta | Descripción |
|---|---|
| `word_launch` / `word_quit` | Abre / cierra Microsoft Word. `word_quit` es seguro: si hay documentos con cambios sin guardar se niega a cerrar y hay que decidir (`save=true` para guardar y cerrar, `forzar=true` para descartar y cerrar) |
| `window_state` | Estado de la ventana: normal/minimized/maximized, visibilidad |
| `kill_word` | Cierra todas las instancias de WINWORD.EXE. Destructivo: mata todo Word del equipo (protege antes los documentos abiertos) |
| `diagnose` | Diagnostica el estado de la conexión COM |

### Documento
| Herramienta | Descripción |
|---|---|
| `document_create` / `document_open` | Crea documento en blanco / abre un archivo |
| `document_save` / `document_close` | Guarda (.docx/.pdf/.doc/.txt/.rtf/.html) / cierra |
| `document_list` / `document_info` | Documentos abiertos / estadísticas |
| `document_get_text` / `document_set_text` | Leer / reemplazar todo el texto |
| `document_headers_footers` | Encabezado y pie de página |
| `document_scroll` | Desplazar la vista (líneas/páginas) |
| `document_print` | Imprimir documento (rangos de páginas) |
| `document_properties` | Leer/escribir metadatos (título, autor, asunto, palabras clave) |
| `document_new_from_template` | Crear desde plantilla (.dotx/.dot) |
| `page_setup` | Orientación, márgenes (portrait/landscape, marginTop/Bottom/Left/Right) |

### Selección y edición
| Herramienta | Descripción |
|---|---|
| `selection_get_text` / `selection_select_all` / `selection_get_info` | Leer selección, seleccionar todo, posición del cursor |
| `selection_move` | Mover cursor (carácter/palabra/línea/párrafo/página...) con `extend` |
| `selection_go_to` | Ir a página/línea/marcador |
| `selection_copy` / `selection_cut` / `selection_paste` / `selection_delete` | Copiar, cortar, pegar, borrar selección |
| `undo` / `redo` | Deshacer / rehacer |
| `text_insert` / `text_insert_paragraph` | Escribir texto / párrafo |
| `text_find_replace` | Buscar y reemplazar en todo el documento |
| `find_next` / `find_previous` | Buscar siguiente/anterior |
| `insert_page_break` | Salto de página |

### Formato
| Herramienta | Descripción |
|---|---|
| `selection_font` / `selection_font_get` | Aplicar/leer fuente (nombre, tamaño, bold, italic, underline, color, highlight) |
| `selection_paragraph` / `paragraph_get` | Aplicar/leer párrafo (alineación, interlineado, espacios, sangrías) |
| `style_apply` / `style_modify` / `style_list` | Aplicar/modificar/listar estilos (multi-idioma) |
| `font_list` | Listar fuentes instaladas (hasta 200) |

### Académico / APA 7
| Herramienta | Descripción |
|---|---|
| `header_page_number` | Número de página en la esquina superior derecha (requisito APA 7) |
| `insert_formatted_paragraph` | Inserta un párrafo completo con estilo, bold/italic, alineación y sangrías en un solo paso (soporta sangría francesa: `leftIndent` + `firstLineIndent` negativo) |
| `paragraph_format_at_cursor` | Formato de párrafo en el cursor sin mover la selección |
| `table_apa_format` | Formato de tabla APA 7: solo líneas horizontales, encabezado centrado en negrita, Times New Roman 12 |
| `cursor_after_last_table` | Coloca el cursor tras la última tabla (para seguir escribiendo) |

### Académico: citas, notas y análisis
| Herramienta | Descripción |
|---|---|
| `footnote_insert` / `footnote_list` / `footnote_delete` | Notas al pie (insertar, listar, eliminar) |
| `source_add` / `source_list` | Registra y lista fuentes en el gestor de citas de Word (XML `b:Source`) |
| `citation_insert` | Inserta una cita (campo `CITATION`) con el tag de una fuente registrada |
| `bibliography_insert` | Genera la bibliografía automática (campo `BIBLIOGRAPHY`, estilo APA) |
| `find_all` | Todas las ocurrencias de un texto con posición `start`/`end` (útil para verificar citas ↔ referencias) |
| `spell_check` | Revisa la ortografía y devuelve los errores |
| `language_set` | Fija el idioma de revisión (`es`, `es-BO`, `en`, `fr`…) en el documento o la selección |
| `document_inspect` | Elimina metadatos y datos personales antes de entregar |
| `field_update_all` | Actualiza todos los campos (índice de contenidos, números de página) |
| `document_activate` | Cambia entre documentos abiertos por `name` o `index` |

### Entorno y gráficos
| Herramienta | Descripción |
|---|---|
| `view_mode` | Modo de vista (print/normal/outline/web/reading), zoom, reglas, marcas de formato |
| `chart_insert` | Gráfico nativo de Word con datos: `column`, `bar`, `line`, `pie`, `area`, `doughnut`, `scatter`, `radar` |

### Contenido, accesibilidad y maquetación
| Herramienta | Descripción |
|---|---|
| `image_list` / `image_delete` | Inventario y eliminación de imágenes (en línea y flotantes) |
| `alt_text_set` | Texto alternativo de imágenes (accesibilidad y requisito APA 7) |
| `caption_insert` | Epígrafes numerados automáticos ("Tabla 1", "Figura 1") |
| `document_merge` | Inserta el contenido de otro `.docx` al final del documento activo |
| `revision_list` / `revision_accept_all` / `revision_reject_all` | Control de cambios: listar, aceptar o rechazar todas las revisiones |
| `table_sort` | Ordena filas por columna (ascendente/descendente, con o sin encabezado) |
| `text_to_table` | Convierte el texto seleccionado en tabla usando un separador |
| `table_autofit` | Ajusta columnas al contenido, a la ventana o a ancho fijo |
| `hyperlink_list` / `hyperlink_remove` | Lista y elimina hipervínculos |
| `style_create` / `style_get` | Crea estilos de párrafo personalizados y lee su definición |
| `column_set` | Texto en 1–5 columnas |
| `line_numbers` | Números de línea (para trabajos legales o de revisión) |

### Análisis estructural y calidad
| Herramienta | Descripción |
|---|---|
| `document_outline` | Jerarquía de encabezados con nivel y página — permite verificar la estructura IMRyD de un vistazo |
| `paragraph_list` | Auditoría de párrafos: estilo, nivel de esquema, alineación, sangrías e interlineado |
| `page_get_text` | Extrae el texto de un rango de páginas (`fromPage`, `toPage`) |
| `readability_stats` | Estadísticas de legibilidad (palabras, oraciones, Flesch / Flesch-Kincaid; si la build de Word no las expone, devuelve una estimación calculada) |
| `document_compare` | Compara el documento activo con otro archivo y devuelve los cambios detectados |
| `autocorrect_set` | Activa/desactiva el corrector automático de Word — desactívalo antes de escribir texto académico para que no altere citas, comillas ni años |
| `header_format` | Numeración de página por sección: `arabic`, `upperRoman`, `lowerRoman`, `upperLetter`, `lowerLetter`, reinicio, inicio, alineación y primera página distinta |

### Lote y control de tiempos
| Herramienta | Descripción |
|---|---|
| `document_batch` | Ejecuta N operaciones en una sola llamada. `atomic=true` agrupa todo en un registro de deshacer (un solo `undo` revierte el lote completo), `stopOnError` detiene al primer error y `dryRun=true` planifica sin ejecutar |
| `undo_record_start` / `undo_record_end` | Registros de deshacer personalizados para agrupar operaciones manuales |
| `undo_available` | Consulta cuántos pasos hay en el historial de deshacer |
| `document_snapshot` | Copia de seguridad del documento sin alterar en qué se está trabajando |
| `timeoutMs` | Toda herramienta de reenvío acepta un tiempo de espera propio en ms (1000–900000) para esa llamada: amplía el límite de 120 s en operaciones lentas (`document_open`, `document_save`, `document_print`, `chart_insert`, `document_info`…). En `document_batch` va dentro de cada operación. |

### Tipografía académica y referencias
| Herramienta | Descripción |
|---|---|
| `selection_font` (ampliado) | Añadido: `superscript`, `subscript`, `strikethrough`, `doubleStrikethrough`, `smallCaps`, `allCaps`, `hidden`, `spacing` (espaciado entre caracteres) |
| `selection_paragraph` (ampliado) | Añadido: `keepNext`, `keepTogether`, `pageBreakBefore`, `widowControl` — evitan títulos huérfanos al final de página |
| `text_find_replace` (ampliado) | Añadido: `wholeWord` y `wildcards` (sintaxis de Word, p. ej. `bully*`) |
| `cross_reference_list` | Lista epígrafes (Tabla/Figura) y marcadores disponibles como destino |
| `cross_reference_insert` | Inserta "ver Tabla 1" o "ver pág. 3" con campos `REF`/`PAGEREF`. Crea el marcador automáticamente si el epígrafe no lo tiene y devuelve `fieldError` si Word no resuelve la referencia |
| `table_of_figures` | Índice de tablas o figuras a partir de los epígrafes |

> Ver [skill OpenCode `imryd-apa7`](#skill-opencode-imryd-apa7) para el flujo completo de investigación documental.

### Tablas (operaciones completas)
| Herramienta | Descripción |
|---|---|
| `table_insert` | Crear tabla (rows × cols, estilo opcional) |
| `table_set_cell` / `table_get` | Escribir/leer celdas |
| `table_add_row` / `table_delete_row` | Añadir/eliminar filas |
| `table_add_column` / `table_delete_column` | Añadir/eliminar columnas |
| `table_delete` | Eliminar tabla completa |
| `table_format` | Bordes (none/single/double/dashed/dotted/thick), color de fondo |
| `cell_merge` | Fusionar celdas |
| `cell_format` | Formato de celda (fondo, alineación, ancho, alto, bold, italic, tamaño) |

### Imágenes y contenido
| Herramienta | Descripción |
|---|---|
| `image_insert` / `image_move` | Insertar / mover/redimensionar imagen |
| `shape_insert` | Insertar forma (rectangle/oval/line) con color y texto |
| `comment_add` / `comment_list` / `comment_delete` | Comentarios del documento |
| `hyperlink_add` | Insertar enlace |
| `field_insert` | Insertar campo (date, page, pages, filename, author, title, time, toc) |

### Índices, listas y marcadores
| Herramienta | Descripción |
|---|---|
| `toc_insert` / `toc_update` | Insertar/actualizar índice de contenidos |
| `list_insert` / `list_indent` / `list_outdent` | Listas (viñetas/numeradas/esquema) |
| `bookmark_insert` / `bookmark_exists` | Marcadores |
| `section_break` | Saltos de sección |

### Avanzado
| Herramienta | Descripción |
|---|---|
| `watermark_add` | Marca de agua de texto |
| `revision_track` | Activar/desactivar control de cambios |
| `password_protect` | Proteger con contraseña |
| `macro_list` / `macro_run` | Listar/ejecutar macros VBA |

## Prueba rápida

```bash
node test/smoke.js           # flujo general (texto, formatos, tablas, imágenes)
node test/apa-imryd-test.js  # flujo académico IMRyD/APA 7 (márgenes, número de página, sangría francesa, tabla APA, PDF)
node test/advanced-test.js   # 51 verificaciones: herramientas académicas, gráficos y entorno
node test/insights-test.js   # 26 verificaciones: estructura, legibilidad, lote y autocorrección
node test/typography-test.js # 24 verificaciones: tipografía, referencias cruzadas, lote atómico, snapshot
```

Abren Word y generan documentos de demostración guardados en `test-output/` (`.docx` y `.pdf`).

## Skill OpenCode: imryd-apa7

Este repositorio incluye una skill lista para OpenCode que combina esta suite de herramientas con la guía metodológica IMRyD (Introducción, Métodos, Resultados y Discusión) en formato APA 7.

Instalación:

```bash
mkdir -p ~/.config/opencode/skills/imryd-apa7
cp skills/imryd-apa7/SKILL.md ~/.config/opencode/skills/imryd-apa7/SKILL.md
```

Con el MCP `word-mcp` activo, pide por ejemplo: *"Elabora una investigación documental IMRyD sobre bullying escolar en formato APA 7"* — la skill guiará portada, márgenes 2,5 cm, número de página, sangría francesa en referencias, tablas APA y exportación a `.docx`/`.pdf`.

## Notas

- El estilo de documento se detecta automáticamente: usa los nombres en inglés (`Heading 1`, `Table Grid`) y el server los resuelve al idioma de tu Word.
- Si cierras Word manualmente, el server se reconecta (o relanza Word) en la siguiente llamada; el documento anterior se pierde. La reconexión **nunca mata Word por su cuenta**: si hay procesos de Word abiertos que no aceptan COM (ocupado o el tuyo con cambios sin guardar), avisa y no destruye nada; solo `kill_word` lo hace a mano alzada.
- Si el cliente MCP se desconecta de golpe, el proceso PowerShell termina pero **Word permanece abierto** con tus documentos (así no pierdes cambios sin guardar). `word_quit` es seguro: se niega a cerrar si hay documentos con cambios sin guardar salvo que pases `save=true` (guarda y cierra) o `forzar=true` (descarta y cierra).
- `document_save` sin `path` solo funciona en documentos ya guardados; si el documento es nuevo, proporciona una ruta.
- Los acentos/emojis funcionan correctamente (todo el protocolo es UTF-8).
- Los argumentos se validan **en estricto**: una clave mal escrita o inventada
  devuelve `Input validation error: Unrecognized key: "..."` en vez de
  descartarse en silencio, así el agente puede corregir su llamada.
- IMPORTANTE para desarrollo: `word_server.ps1` debe mantenerse **100 % ASCII** (PowerShell 5.1 lee los `.ps1` sin BOM como ANSI y corrompería los acentos).
