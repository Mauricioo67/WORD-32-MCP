# Diagnóstico MCP Word: qué falla y por qué

## 1. Síntoma original y causa raíz

El síntoma era «no encuentra el COM de Word»: el puente arrancaba (proceso
PowerShell con PID), pero las llamadas reales (`style_list`, `document_open`…)
fallaban o no respondían dentro del timeout del cliente MCP
(`MCP error -32001: Request timed out`).

Causa raíz confirmada: **arquitectura**. Word solo expone su COM a procesos de la
misma arquitectura. En este equipo Word está instalado en **32 bits**
(`C:\Program Files (x86)\...`) y se lanzaba un **PowerShell de 64 bits**.
`src/infraestructura/resolvedor-powershell.js` lee la arquitectura real de
`WINWORD.EXE` desde su cabecera PE, consulta el registro en las dos vistas y
elige el PowerShell de esa misma arquitectura, verificándolo en ejecución.

Las rutas candidatas de `WINWORD.EXE` y el CLSID del servidor COM están en
**`config/deteccion-word.json`**, una sola fuente que también leen los módulos
`.ps1`. Antes estaban escritas dos veces (en JS y en PowerShell) y ya divergían:
faltaban Office15 y Office14 en la lista de PowerShell. Si hay que añadir una
ruta de instalación nueva, se añade ahí y sirve para los dos lenguajes.

## 2. Medición 2026-10-26: el fallo por arquitectura es silencioso, no siempre un error

Hasta ahora se asumía que un intérprete de la arquitectura equivocada fallaba con
`TYPE_E_CANTLOADLIBRARY` (0x80029C4A). Medido en este equipo (Word 32 bits):

| Intérprete | `New-Object -ComObject Word.Application` | `.Version` / `.Name` / `.Path` | `.Documents.Count` |
|---|---|---|---|
| SysWOW64 (32 bits) | OK | `16.0`, `Microsoft Word`, ruta real | 0 |
| System32 (64 bits) | OK (no lanza) | **vacío** | 0 |

Medición reproducible con [`../tmp/sonda-64bits.mjs`](../tmp/sonda-64bits.mjs)
(`node tmp/sonda-64bits.mjs`): crea la instancia desde 64 bits y ella misma
informa las propiedades vacías, además de mostrar que `launch` sí responde
cuando Word ya está en el ROT.

Es decir: el objeto **se crea** pero queda degradado, con las propiedades tipadas
vacías; los métodos sí responden. Eso reproduce exactamente el «motor encendido
sin llaves»: el puente arranca, la primera comprobación parece buena y el resto
devuelve datos vacíos o falla más tarde.

Consecuencia corregida: `diagnose` daba **OK falso** en ese escenario. Ahora, si
el objeto se crea pero no expone `Version` ni `Path`, informa
`comCreate: "PARCIAL"` con `arquitecturaIncoherente: true` y la explicación de qué
intérprete usar. Ver `test/entornos.mjs`, que ejercita esa rama con el
`powershell.exe` real de System32.

También se dejó de reintentar `0x80029C4A` en `Invoke-Com`: un fallo de
arquitectura es permanente, y reintentarlo 12 veces con 150 ms solo retrasaba el
mensaje.

## 3. Cuello de botella de estilos (ya resuelto)

Leer `Style.Name` (nombre inglés) dentro de un bucle sobre `Doc.Styles` cuesta
~200 ms por lectura en este equipo: recorrer los 373 estilos tardaba **73 s**,
más que el timeout de 60 s del cliente. Además el mapa `inglés → local` de
`Resolve-StyleName` tenía mal `table grid` (el nombre real es *Tabla con
cuadrícula*).

Corregido: una sola pasada por `NameLocal`, mapa verificado y error rápido si el
estilo no existe. Resultado medido: `table_insert` con estilo 54 s → 1,8 s;
`style_list` ~75 s → 2,2 s.

## 4. Cómo diagnosticar hoy

```bash
cd word-mcp
npm run lint             # ESLint: errores y codigo muerto
npm run diagnose         # arquitectura de Word/PowerShell + prueba real de COM
npm run test:entornos    # Word de 64 bits y equipo sin Word, contra el código real
npm run check:ascii      # los 14 .ps1 deben seguir siendo 100 % ASCII
```

`npm run diagnose` en un equipo sano imprime, entre otras líneas:

```
Word (cabecera PE)       32 bits
PowerShell elegido       C:\Windows\SysWOW64\...\powershell.exe
PowerShell (real)        32 bits
Coinciden                SI
Crear Word.Application   OK
```

Si imprime `PARCIAL (el objeto existe pero Word no responde)`, el intérprete y
Word tienen arquitecturas distintas: usa `WORD_MCP_POWERSHELL` para apuntar al
correcto o revisa la detección.

Prueba de vida del servidor de PowerShell sin pasar por MCP:

```bash
cd word-mcp
printf '{"id":1,"command":"ping","args":{}}\n' | powershell -NoProfile -ExecutionPolicy Bypass -File powershell/word_server.ps1
# {"ok":true,"data":{"pong":true},"id":1}
```

## 5. Historial de fallos ya resueltos

- **Arquitectura 32/64**: resuelto con la detección por cabecera PE y la elección
  del intérprete homólogo (resolvedor + `resolvedor-powershell.test.js`).
- **Estado del puente**: handshake de arranque con `ping`, relanzado si el proceso
  muere y matado el árbol de procesos al vencer un timeout (`test/resilience.mjs`).
- **Encoding ASCII**: los `.ps1` deben seguir siendo ASCII puro porque PowerShell
  5.1 lee los archivos sin BOM como ANSI; había acentos en comentarios que
  corrompían comparaciones de estilos localizados. Lo vigila `npm run check:ascii`.
- **Contexto de las pruebas**: los scripts de prueba cargan el puente por ruta
  relativa desde `test/` (evita `require is not defined in ES module scope` y el
  `Cannot read properties of undefined (reading 'then')` de las primeras sondas).
- **Escapes JSON**: los mensajes se construyen con `JSON.stringify`, no a mano;
  una secuencia de escape doble producía `Comando desconocido:` antes de llegar a
  COM.
- **Empaquetado OOXML**: el `.docx` que Word marcaba como corrupto tenía
  *local file headers* y *central directory* inconsistentes, offsets desbordados y
  un encabezado basura antes de la central directory; se reconstruyó el ZIP.
- **Catálogo incompleto al arrancar** (2026-10-26): `construirServidor()` listaba
  los módulos de herramientas a mano y omitía cinco dominios (imágenes,
  académicas, contenido, edición y referencias): el servidor de producción
  arrancaba con 91 de 129 herramientas y respondía `Herramienta desconocida`
  para el resto. Además `DOMINIOS` se recorría como si llevara módulos cuando
  llevaba arrays, así que el arranque real lanzaba `Se esperaba una lista de
  definiciones`. Hoy se registra `todasLasHerramientas` desde `herramientas/indice.js`.
- **`word_launch` / `word_quit` no llegaban a PowerShell** (2026-10-26): las
  herramientas enviaban `word_launch`/`word_quit`, pero el servidor PowerShell
  registra `launch`/`quit`, y `word_health` apuntaba a un comando inexistente.
  Corregido: los comandos son `launch`/`quit` (catálogo `comandoPowerShell`) y
  `word_health` pasó a tener lógica propia que responde con el estado del puente.
- **Cuatro herramientas documentadas no existían** (2026-10-26): `window_state`,
  `kill_word`, `document_scroll` y `view_mode` estaban en README, en el catálogo
  de referencia y en PowerShell, pero habían desaparecido del registro JS
  (125 en vez de 129). Restauradas con sus esquemas originales.
- **`document_list` con 0 o 1 documento** (2026-10-26): PowerShell desenrolla
  los arreglos al devolverlos, así que la lista llegaba como `null` (0 docs) u
  objeto (1 doc) en vez de arreglo. Corregido con coma unaria en
  `Get-OpenDocuments`.
- **Rutas relativas ancladas a la carpeta de Word** (2026-10-26): `document_open`,
  `document_save`, etc. resolvían rutas relativas contra el directorio del
  proceso de Word. Ahora el caso de uso las convierte en absolutas contra el
  directorio de arranque del servidor (`dominio/rutas.js`) y PowerShell aplica
  `Resolve-McpRuta` como red de seguridad; `document_create` guarda ya en esa
  carpeta (ver `tmp/prueba-cwd.mjs`, la prueba real que lo comprueba).

## 6. Seguridad de datos durante la recuperación (2026-11-07)

Riesgo detectado en la ronda anterior: la recuperación de conexión COM era
destructiva y podía borrar trabajo del usuario.

| Riesgo | Antes | Ahora |
|---|---|---|
| `word_quit` con cambios sin guardar | `Quit($wdDoNotSave)` descartaba todo, incluso documentos de la instancia que no eran del servidor | Detecta `.Saved` por documento; se niega a cerrar y pide decidir (`save=true` / `forzar=true`) |
| `Get-WordInstance` sin conexión | `Kill-AllWord` (todos los WINWORD del equipo) y relanzar | Reintenta la conexión; solo lanza Word nuevo si NO hay procesos WINWORD; con procesos vivos avisa sin destruir |
| `Invoke-Safe` con COM roto | `Kill-AllWord` a ciegas | Reconecta sin matar; solo limpia el PID que el propio puente lanzó (`$global:InicioWordPid`) y solo si era el |
| `kill_word` | mata todos los WINWORD | Igual: es destructivo por diseño, pero es una llamada explícita del agente y está documentado como tal |

Complementos de la misma ronda: `timeoutMs` se valida en estricto en Node
(antes se descartaba en silencio fuera de `[1000, 900000]`),
`Get-SyllableEstimate` usa el texto real (antes variables inexistentes => 0
silabas), `ConvertTo-Json` responde con `-Depth 16` y `macro_run` advierte en
su descripción que ejecuta código arbitrario.

## 7. Referencias conservadas en `archive/`

Las sondas que se usaron para llegar a estas conclusiones (`probe_mcp.sh`,
`diagnose-word.ps1`, `diagnose-net.ps1`, las sondas de ZIP…) están en
[`../archive/diagnostics`](../archive/diagnostics). Los scripts de trabajo de esta
ronda están en [`../tmp`](../tmp).
