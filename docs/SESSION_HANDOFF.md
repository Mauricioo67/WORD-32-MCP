# Handoff: MCP Word (v2.0)

Actualizado: 2026-10-26. Este documento sustituye a los anteriores.

## 1. Causa del fallo original ("no encuentra el COM de Word")

Word está instalado **solo en 32 bits**
(`C:\Program Files (x86)\Microsoft Office\Root\Office16\WINWORD.EXE`) y su
servidor COM está registrado únicamente en la vista de 32 bits del registro.

Comprobado en esta máquina:

| Intérprete | `New-Object -ComObject Word.Application` | Resultado |
|---|---|---|
| PowerShell 64 bits (`System32`) | **objeto degradado** (no lanza) | `Version`, `Name` y `Path` llegan **vacíos**; `Documents.Count` responde. En otras builds el primer uso tipado falla con `TYPE_E_CANTLOADLIBRARY` (`0x80029C4A`) |
| PowerShell 32 bits (`SysWOW64`) | funciona | Word 16.0, `Documents.Count` OK |

Por eso el fallo parecía «no encuentra el COM»: la creación no falla, falla lo que
viene después. `diagnose` informa `comCreate: "PARCIAL"` y
`arquitecturaIncoherente: true` cuando detecta ese objeto a medias, y
`npm run test:entornos` reproduce la rama con el `powershell.exe` real.

`src/infraestructura/resolvedor-powershell.js` lee la arquitectura real de
`WINWORD.EXE` desde su cabecera PE, consulta `LocalServer32` en ambas vistas del
registro, elige el PowerShell de la misma arquitectura y **verifica** esa
arquitectura ejecutándolo. Si se instala Office de 64 bits, se adapta solo.

## 2. Reescritura por capas (v2.0)

El servidor pasó de un archivo de 1.229 líneas con 129 herramientas a capas con
responsabilidades separadas. El detalle está en
[`ARQUITECTURA.md`](ARQUITECTURA.md).

```
src/dominio           errores, catálogo de comandos, formato de respuesta
src/aplicacion        puerto de Word, registro validado, caso de uso
src/infraestructura   resolvedor, puente PowerShell, adaptador MCP, composición
src/herramientas      129 herramientas como datos, agrupadas por dominio
src/servidor.js       entrada: conecta al transporte stdio
```

PowerShell también quedó dividido: `powershell/word_server.ps1` es un
despachador de 49 líneas y los 128 comandos viven en
`powershell/modulos/<dominio>.ps1`, registrados en `$global:Comandos`.

## 3. Verificación de que el refactor no cambió el contrato

Antes de tocar nada se volcó el catálogo MCP completo (`test/utilidades/volcar-catalogo.mjs`).
Después del refactor se volvió a volcar y se comparó byte a byte:

- **129 herramientas, catálogo idéntico** (nombres, descripciones y esquemas JSON).
- **128 comandos PowerShell, conjunto idéntico** (`diff` sin diferencias).
- Scripts `.ps1` siguen siendo 100% ASCII (`npm run check:ascii`).

## 4. Pruebas ejecutadas

| Comando | Resultado |
|---|---|
| `npm run test:unitarios` | 113 pruebas, 0 fallos (sin abrir Word) |
| `npm run test:cobertura` | 100 % líneas · 90,40 % ramas · 98,36 % funciones (umbral 90) |
| `npm run lint` | ESLint 10: 0 errores, 0 avisos |
| `npm audit` | 0 vulnerabilidades (zod v4, SDK 1.32.2) |
| `npm run test:bridge` | flujo directo contra Word OK |
| `npm run test:resilience` | arquitectura 32/32, COM OK, recuperación tras matar el proceso |
| `npm run test:e2e` | handshake MCP, 129 herramientas, ciclo completo |
| `npm run test:entornos` | 33 comprobaciones: Word de 64 bits y equipo sin Word contra el código real |
| `npm test` | 0 fallos: estilos, tablas, imagen, encabezados, DOCX y PDF |

## 5. Estado del repositorio

- `archive/diagnostics/` — 60 sondas de las sesiones de depuración del ZIP/COM.
- `archive/legacy-scripts/` — scripts de generación de DOCX y los codemods usados
  para dividir el monolito (documentan cómo se hizo).
- `test/utilidades/volcar-catalogo.mjs` — útil para verificar futuros refactors.

## 6. Notas para después

- **Detección de Word con fuente única**: CLSID y rutas viven en
  `config/deteccion-word.json`; lo leen `resolvedor-powershell.js` y
  `comun.ps1`. Una ruta de Office nueva se anade ahi, una sola vez.
- **`zod` v4**: decisión aplicada de anunciar **y** cumplir
  `additionalProperties: false` — el adaptador envuelve cada esquema en
  `z.strictObject`, así que una clave inventada da `Unrecognized key` en vez de
  ignorarse. También salió de `tool()` (deprecada en el SDK) hacia
  `registerTool`. `timeoutMs` se declara una sola vez en el adaptador (126
  reenvíos) en vez de estar copiado en 4 esquemas. Comparar catálogos con
  `test/utilidades/volcar-catalogo.mjs` antes de tocar esquemas otra vez.

- Diferencia entre arquitecturas: el fallo puede ser **silencioso** (objeto creado
  con propiedades vacías) en vez de `0x80029C4A`. `diagnose` ya lo distingue;
  `Invoke-Com` ya no reintenta ese HRESULT como si fuera transitorio.
- El antiguo `oxml-toolbox.mjs` (lectura de .docx sin Word) no lo usaba el
  servidor y quedó en `archive/legacy-scripts/`.
- Si el cliente MCP apuntaba a `src/server.js`, hay que cambiar la ruta a
  `src/servidor.js` (ver `mcp-config.example.json`).
- Las herramientas con lógica propia son `word_health` y `document_batch`;
  el resto (incluido `diagnose`) son reenvíos declarativos.
