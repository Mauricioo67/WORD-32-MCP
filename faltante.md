# Faltante — qué queda por hacer

Estado al 2026-10-26, tras la ronda que cerró las verificaciones de entorno.
Este documento lista **solo lo que falta**; el diseño está en
[`docs/ARQUITECTURA.md`](docs/ARQUITECTURA.md) y los fallos ya resueltos en
[`docs/DIAGNOSE.md`](docs/DIAGNOSE.md).

## Punto de partida (lo que ya funciona)

| Verificación | Resultado |
|---|---|
| `npm run test:unitarios` | 113 pruebas, 0 fallos |
| `npm run test:cobertura` | 100 % líneas · **90,40 % ramas** · 98,36 % funciones (umbral 90) |
| `npm run lint` | ESLint: 0 errores, 0 avisos |
| `npm audit` | **0 vulnerabilidades** (SDK de MCP actualizado y `zod` en v4) |
| `npm run test:bridge` | flujo directo contra Word OK |
| `npm run test:resilience` | arquitectura 32/32, COM OK, recuperación tras matar el proceso |
| `npm run test:e2e` | handshake MCP, 129 herramientas, ciclo completo OK |
| `npm run test:entornos` | 33 comprobaciones: Word de 64 bits y equipo sin Word, contra el código real |
| `npm test` | 0 fallos, genera DOCX y PDF |
| `npm run test:academic` | 24 verificaciones en verde |
| `npm run check:ascii` | 14 archivos `.ps1`, 0 caracteres no ASCII |
| Arranque desde cualquier cwd | verificado con `tmp/sonda-cwd.mjs` (initialize + 129 herramientas con cwd `C:\`) |
| Agentes configurados | **opencode** y **Claude Code** apuntando a `src/servidor.js` |
| Catálogo MCP | 129 herramientas, mismos esquemas que antes del refactor |
| Comandos PowerShell | 128 comandos, sin cambios |

---

## Cerrado en esta ronda (no repetir)

- **Duplicación JS ↔ PowerShell eliminada.** El CLSID y las 8 rutas de
      `WINWORD.EXE` vivían en `resolvedor-powershell.js` y otra vez en
      `comun.ps1` (ya divergían: faltaban Office15/14). Ahora hay una sola
      fuente: `config/deteccion-word.json`, leída por ambos lenguajes.
      `Find-WordExe` además valida con `Test-Path` la ruta del registro (en la
      vista de 64 bits `LocalServer32` apunta a un `Program Files` inexistente).
      La prueba `test/unitarios/deteccion-compartida.test.js` prohíbe volver a
      codificar rutas en un `.ps1`.
- **ESLint añadido** (`npm run lint`, ESLint 10 con flat config, solo
      `src test scripts`; sin reglas de estilo para no pelear con la convención
      existente). Encontró 6 errores y 1 aviso: `cause` perdida en un `throw`,
      4 variables/importaciones muertas en `test/`, un `eslint-disable` obsoleto
      y un `setImmediate` sin declarar. Todo corregido, 0 pendientes.
- **`zod` v3 → v4** y SDK de MCP 1.12 → 1.32.2: `npm audit` pasó de 8
      vulnerabilidades (1 crítica, 4 altas) a **0**. Verificado con
      `test/utilidades/volcar-catalogo.mjs` (129 herramientas) y con llamadas
      reales al servidor.
- **Decisión tomada: esquema publicado estricto.** Con zod v4 los esquemas
      dejaron de anunciar `additionalProperties: false`, lo que hacía que el
      contrato dijera una cosa y el servidor hiciera otra (aceptaba y
      descartaba en silencio). Se decidió anunciar la verdad y además
      cumplirla: el adaptador envuelve cada esquema en `z.strictObject`, así que
      **los 129 esquemas anuncian `additionalProperties: false`** y una clave
      inventada devuelve
      `Input validation error: Unrecognized key: "..."` en vez de ignorarse
      (probado contra el servidor vivo). Se aprovechó para salir de `tool()`,
      que el SDK marca como **deprecada**, usando `registerTool`.
- **`timeoutMs` unificado y dejó de ser mentira.** El puente lo acepta en
      cualquier comando, pero estaba copiado en 4 esquemas y faltaba en el resto:
      `test/insights-test.js` lo mandaba a `document_info` y se descartaba sin
      avisar (la espera extra nunca existió). Ahora lo declara una sola vez el
      adaptador — **126 reenvíos lo publican, las 3 herramientas con lógica
      propia no lo consumen** — y las 4 declaraciones duplicadas se eliminaron.
- **Cobertura rebañada sin bajar el umbral**: al hacer testeable
      `cargarDeteccion()` se cubrieron sus ramas de error; umbral 90 sigue intacto.

- **Arranque roto y catálogo incompleto** (2026-10-26): `construirServidor()`
      recorría `DOMINIOS` como si llevara módulos cuando llevaba arrays
      (`Se esperaba una lista de definiciones` al arrancar `src/servidor.js`) y
      omitía 5 dominios del índice (129 → 91 herramientas registradas). Ahora
      registra `todasLasHerramientas` desde `herramientas/indice.js`.
- **`word_launch`/`word_quit` no existían en PowerShell** (2026-10-26): se
      enviaban como `word_launch`/`word_quit` y el servidor solo registra
      `launch`/`quit`; `word_health` apuntaba a un comando inexistente y ahora
      es lógica propia sobre el puente (incluye `directorioTrabajo`).
- **4 herramientas documentadas habían desaparecido**: `window_state`,
      `kill_word`, `document_scroll` y `view_mode` (125 en vez de 129) —
      restauradas con sus esquemas del catálogo de referencia.
- **`document_list` con 0 o 1 documento devolvía `null`/objeto** (PowerShell
      desenrolla arreglos): corregido con coma unaria en `Get-OpenDocuments`.
- **Rutas relativas ahora ancladas al agente**: todo `path` relativo se
      resuelve contra el directorio donde se arrancó el servidor
      (`src/dominio/rutas.js` + `Resolve-McpRuta` en PowerShell), y
      `document_create` guarda ahí (`DocumentoN.docx` o la ruta dada, creando
      carpetas). Prueba real: `node tmp/prueba-cwd.mjs` (crea, guarda, abre y
      verifica los 3 archivos en la carpeta del agente).

- **Verificación con Word de 64 bits** — `npm run test:entornos` ejercita la rama
  alternativa del resolvedor con el `powershell.exe` real de System32 y mide su
  arquitectura (`bitsDePowerShell`), no con dobles.
- **Verificación en equipo sin Word** — el mismo script arranca el **puente y el
  servidor MCP reales** con la detección de Word simulada (no se puede
  desinstalar Office sin tocar el equipo) y comprueba que `word_health` y
  `diagnose` informan `wordEncontrado=false` / `bitsWord=null` sin colgarse, y que
  sin ningún PowerShell utilizable el cliente recibe
  `Error [ARQUITECTURA]: … Word detectado: no encontrado.` en menos de 5 s.
- **Falso OK de `diagnose` con la arquitectura equivocada** — medido: desde un
  intérprete de 64 bits, `New-Object -ComObject Word.Application` devuelve un
  objeto con `Version`/`Name`/`Path` **vacíos** y `Documents.Count` correcto. El
  diagnóstico decía `OK`; ahora dice `comCreate: "PARCIAL"`, marca
  `arquitecturaIncoherente` y explica qué intérprete usar. Cubierto por
  `test:entornos`.
- **`Invoke-Com` reintentaba `0x80029C4A`** (arquitectura) como si fuera un error
  transitorio: 12 reintentos × 150 ms antes de informar. Ahora falla de inmediato.
- **Configs de cliente** (estaban rotas o vacías): `~/.config/opencode/opencode.json`
  apuntaba a `src\server.js` (inexistente) → `src\servidor.js`; `~/.claude.json`
  tenía `mcpServers` vacío → entrada `word` en el scope de usuario, con copia en
  `~/.claude.json.bak-antes-word-mcp`. Claude Desktop y Cursor no están
  instalados; VS Code no tiene MCP configurado; Freebuff usa su interfaz.
- **README**: los tres snippets usaban la ruta vieja `src\server.js`; se quitó la
  sección «Arquitectura» duplicada y obsoleta (hablaba de `src/server.js`,
  `src/bridge.js` y `src/powershell/`), y se añadió `test:entornos`.
- **Arquitectura forzada**: `WORD_MCP_WORD_BITNESS=64` informa
  `PowerShell 64 bits: si (incorrecto para Word 32)`.
- **`$id`/`$a` renombradas** en los 13 `.ps1`: 389 + 325 usos, incluidos los
  comentarios de cabecera (`tmp/renombrar-variables.mjs`).
- **Cuello de botella de 73 s en estilos**, **`test/mcp-e2e.mjs` sin falso verde**,
  **`docx` fuera del `package.json`**, **`archive/`** conservado salvo los dos
  codemods ya ejecutados, **cobertura** 76 % → 90 % de ramas (umbral fijado en 90).

---

## Cerrado en esta ronda 2 (2026-11-07): seguridad de datos y calidad

- **`word_quit` ya no descarta en silencio.** Antes `save=false` (default)
  hacía `Quit($wdDoNotSave)`: cualquier documento con cambios sin guardar de la
  instancia (incluidos los del usuario, porque Word es un COM singleton y
  `GetActiveObject` se une a cualquier Word abierto) se descartaba. Ahora se
  detecta `.Saved` por documento antes de decidir: con cambios sin guardar
  rechaza la llamada listando los documentos y pide decidir (`save=true`
  guardar y cerrar, `forzar=true` descartar y cerrar). Esquema de
  `word_quit` ampliado con `forzar` (catálogo: solo ese cambio).
- **Recuperación COM no destructiva.** `Get-WordInstance` ya no mata procesos
  WINWORD al no poder conectarse (mataba el Word del usuario ante un fallo de
  detección): reintenta la conexión (hasta 10 s) y, si sigue sin conectar,
  avisa con un mensaje accionable; solo lanza un Word nuevo cuando NO hay
  ningún proceso WINWORD, y recuerda su PID (`$global:InicioWordPid`).
  `Kill-AllWord` acepta `-SoloPid` para matar solo la instancia que lanzó el
  puente; `Invoke-Safe` reconecta sin matar y solo limpia (y solo ese proceso)
  si la instancia muerta era nuestra. `kill_word` conserva su comportamiento
  global explícito.
- **`timeoutMs` estricto en Node.** El puente dejaba descartar en silencio un
  `timeoutMs` fuera de `[1000, 900000]`. Ahora se valida en el caso de uso
  (`ejecutar-herramienta.js`) con el mismo formato de error estricto
  (`Input validation error: timeoutMs debe ser un entero entre 1000 y 900000`)
  y no llega al puente si es inválido (además cubre las operaciones de
  `document_batch`, que pasan por el mismo punto).
- **`Get-SyllableEstimate` arreglado.** Usaba variables inexistentes (`$t`,
  `$vv`): devolvía siempre 0 y la estimación de sílabas de
  `readability_stats` era falsa cuando Word no expone la métrica. Ahora usa el
  texto real, normaliza acentos con `Convert-ToAscii` y cuenta grupos de
  vocales (`[aeiouy]+`, `y` cuenta como vocal). Verificado contra el módulo
  con casos reales (español e inglés).
- **Robustez del puente PS.** `ConvertTo-Json` sube a `-Depth 16`
  (`$global:ProfundidadJson`): a profundidad 10 Word podia truncar respuestas
  anidadas. El despachador ya no confía en `$peticion.id` cuando el JSON
  está malformado (responde con id 0).
- **`macro_run` avisa del riesgo.** La descripción de la herramienta explica
  que ejecuta VBA arbitrario (vector de inyección clásico con documentos no
  confiables); la documentación no se duplica en el `.ps1` (decisión vigente).

Verificación de la ronda: lint 0, 121 unitarias en verde, catálogo antes/después
con exactamente 2 cambios intencionales, `.ps1` 100 % ASCII, sintaxis PS parseada
y flujo real con Word (`test:bridge`) OK.

---

## 1. Lo que sigue sin poder verificarse en este equipo

Requiere hardware o una instalación que aquí no existen; no es trabajo de código
pendiente.

- [ ] **Un Office de 64 bits real.** Aquí solo hay Office de 32 bits
      (`C:\Program Files (x86)\...`, confirmado leyendo la cabecera PE). La rama
      del resolvedor está probada con el intérprete real de 64 bits, pero no
      contra un Word de 64 bits manejado por COM.
- [ ] **Un Windows sin Word instalado.** Cubierto con la detección inyectada
      (§ anterior); falta verlo en una máquina real sin Office para confirmar el
      mensaje de COM de Word en ese escenario.

## 2. Acción que solo tú puedes hacer (una vez por agente)

- [ ] Registrar el servidor en cada cliente MCP que vayas a usar: la entrada está
      en [`mcp-config.example.json`](mcp-config.example.json) y en los snippets
      del README (`node` + ruta absoluta a `src/servidor.js`). En este equipo ya
      están hechas **opencode** (`~/.config/opencode/opencode.json`) y
      **Claude Code** (`~/.claude.json`, scope de usuario). Claude Desktop y
      Cursor no están instalados; **Freebuff se configura desde su propia
      interfaz** (MCP → añadir servidor con ese `node` + ruta).
- [ ] Si dejas de usar la alternativa antigua, borra la entrada
      `word-mcp-win32com` de `opencode.json`: apunta a un `.py` de otro intento y
      está en `"enabled": false`.
- [ ] La skill de OpenCode ya está instalada en
      `~/.config/opencode/skills/imryd-apa7/`; si cambias de equipo, copiarla con
      el comando del README.

## 3. Decisiones tomadas (no reabrir sin motivo)

- No subir las ramas de `puente-powershell.js` al 90 % (83 %): no comprometen el MCP.
- No duplicar la documentación de cada comando en los `.ps1`: vive en
  `descripcion` de cada herramienta MCP.
- No pinar `zod`: el `package-lock.json` ya fija la versión.
- No detectar Word por `App Paths`/`InstallRoot` en el resolvedor: la cabecera PE
  del registro COM basta en los equipos probados. Si aparece un equipo donde no
  se detecta, ese es el primer sitio donde mirar.

---

## Cómo retomar

```bash
cd word-mcp
npm run lint             # ESLint sobre src, test y scripts
npm run test:unitarios      # rápido, sin Word
npm run test:cobertura      # umbral 90 de ramas, falla si baja
npm run check:ascii         # los .ps1 siguen 100 % ASCII
npm run diagnose            # arquitectura + COM real
npm run test:entornos       # 64 bits y sin Word (crea y limpia sus propios procesos)
npm test                    # flujo completo con Word
```

Antes de cualquier refactor nuevo: volcar el catálogo y comparar.

```bash
node test/utilidades/volcar-catalogo.mjs docs/catalogo-antes.json
# ...refactor...
node test/utilidades/volcar-catalogo.mjs docs/catalogo-despues.json
```
