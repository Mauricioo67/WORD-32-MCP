# Arquitectura del servidor

Documento de referencia del diseno por capas. Explica que vive en cada carpeta,
que reglas respeta y como se aplican los principios SOLID en concreto.

```
src/
├─ dominio/            Reglas y contratos que no dependen de nada externo
│  ├─ errores.js       Jerarquia de errores con codigo estable
│  ├─ catalogo-comandos.js  Traduccion nombre MCP -> comando PowerShell
│  └─ resultado.js     Formato de la respuesta visible para el agente
│
├─ aplicacion/         Casos de uso: orquestan el dominio y el puerto
│  ├─ puerto-word.js   Interfaz que debe cumplir cualquier acceso a Word
│  ├─ registro-herramientas.js  Coleccion validada de definiciones
│  └─ ejecutar-herramienta.js   Resuelve la definicion y la ejecuta
│
├─ infraestructura/    Detalles tecnicos: SDK, procesos, registro de Windows
│  ├─ resolvedor-powershell.js  Detecta bits de Word y elige PowerShell
│  ├─ puente-powershell.js      Implementa PuertoWord sobre un proceso vivo
│  ├─ adaptador-mcp.js          Publica el registro en el SDK de MCP
│  └─ composicion.js            Raiz de composicion: une todas las piezas
│
├─ herramientas/       Datos: nombre, descripcion, esquema y comando
│  ├─ aplicacion.js, documentos.js, texto.js, format.js, tablas.js, ...
│  └─ indice.js        Agrega los modulos en una sola lista
│
└─ servidor.js         Entrada: conecta el servidor al transporte stdio

config/
└─ deteccion-word.json Unica fuente de verdad para detectar Word (CLSID y rutas):
                       la leen el resolvedor de Node y los modulos .ps1

powershell/
├─ word_server.ps1     Despachador: lee JSON, busca el comando y responde
└─ modulos/
   ├─ constantes.ps1   Enums de Word (wdCharacter, wdSaveChanges, ...)
   ├─ comun.ps1        Utilidades: Get-WordInstance, Invoke-Safe, Send-Result
   ├─ aplicacion.ps1 ... edicion.ps1   Un archivo por dominio
```

## Dependencias entre capas

```
herramientas -> dominio
aplicacion   -> dominio
infraestructura -> aplicacion, dominio
servidor     -> infraestructura
```

Nunca al reves. En particular:

- `dominio` no importa `zod`, ni el SDK de MCP, ni `child_process`.
- `herramientas` solo importa `zod` y, cuando necesita traducir nombres,
  `dominio/catalogo-comandos.js`.
- Ninguna herramienta conoce `PuentePowershell`: recibe `{ ejecutar, puerto }`.

## SOLID aplicado

**S — responsabilidad unica.** Cada archivo tiene un motivo para cambiar:
`errores.js` cambia si cambia la taxonomia de fallos, `puente-powershell.js` si
cambia el protocolo con PowerShell, `herramientas/documentos.js` si se agrega
una operacion de documentos. El servidor antiguo tenia 1.229 lineas y 129
herramientas en un solo archivo; hoy `src/` suma unas 2.200 lineas repartidas en 25
archivos, el mas grande es `puente-powershell.js` (397) y la funcion mas larga
es `resolverPowerShell` (74 lineas). El monolito PowerShell de 2.848 lineas
quedo en 49 + un archivo por dominio (el mayor, `formato.ps1`, 628).

Conocimiento compartido entre lenguajes: el CLSID del servidor COM y las rutas
de `WINWORD.EXE` viven una sola vez, en `config/deteccion-word.json`. Si
Node y PowerShell los codificaran por separado divergirian: uno diria
"no encontrado" mientras el otro diria lo contrario. Hay una prueba que
prohibe volver a codificar rutas en un `.ps1`.

**O — abierto/cerrado.** Agregar una herramienta no obliga a editar el nucleo:
se agrega una entrada en el modulo del dominio correspondiente. Agregar un
dominio nuevo es un archivo mas `herramientas/*.js` y una linea en
`herramientas/indice.js`. En PowerShell, un comando nuevo es una entrada en
`$global:Comandos`, sin tocar el despachador.

**L — sustitucion de Liskov.** El contrato es `PuertoWord` (`ejecutar`,
`estado`, `diagnostico`, `cerrar`). Las pruebas unitarias lo implementan con un
doble (`test/unitarios/puente-powershell.test.js`) sin que el caso de uso note
la diferencia.

**I — segregacion de interfaces.** `RegistroHerramientas` no expone el SDK;
`publicarHerramientas` recibe cualquier objeto con `tool(...)`, lo que permite
probarlo con un servidor falso de diez lineas.

**D — inversion de dependencias.** `PuentePowershell` acepta `resolver` y
`lanzarProceso` inyectados; `construirServidor` acepta `puerto`. La
infraestructura se elige en `composicion.js`, no dentro de la logica.

## Reglas de estilo

- Nombres de clases, funciones y variables en espanol; los identificadores de
  herramientas MCP se mantienen en ingles porque son API publica.
- Comentarios explican *por que*, no *que*.
- JSDoc en todas las exportaciones de `dominio`, `aplicacion` e
  `infraestructura`.
- Cada definicion de herramienta declara **una** via: `comando` (reenvio al
  servidor de Word) o `ejecutar` (logica propia). El registro lo valida.
- Los archivos `.ps1` deben seguir siendo 100% ASCII: PowerShell 5.1 lee los
  scripts sin BOM como ANSI. `npm run check:ascii` lo verifica.

## Pruebas

| Comando | Que cubre |
|---|---|
| `npm run test:unitarios` | Dominio, registro, caso de uso, adaptador, puente con dobles, lote, resolvedor |
| `npm run test:cobertura` | Lo anterior con cobertura de lineas/ramas/funciones |
| `npm run test:bridge` | Puente real contra Word |
| `npm run test:resilience` | Arquitectura 32/64 y recuperacion tras matar el proceso |
| `npm run test:e2e` | Handshake MCP por stdio y llamadas reales |
| `npm run test:entornos` | Word de 64 bits y equipo sin Word, con el codigo real |
| `npm run test:academic` | Herramientas academicas: APA, IMRyD, tipografia |
| `npm test` | Flujo completo: estilos, tablas, imagen, PDF |
| `npm run diagnose` | Arquitectura detectada y prueba real de COM |
| `npm run check:ascii` | Que los 14 `.ps1` sigan siendo 100% ASCII |
| `npm run lint` | ESLint sobre `src`, `test` y `scripts` (errores, no estilo) |

Las pruebas unitarias no abren Word: usan `node:test`, un puerto falso y un
`ChildProcess` simulado. Las de integracion son las que tocan Word de verdad.

## Como agregar una herramienta

1. Elegir el dominio en `src/herramientas/<dominio>.js`.
2. Agregar la entrada:

```js
{
  nombre: 'document_export_markdown',
  descripcion: 'Exporta el documento activo a Markdown en path.',
  comando: 'document_export_markdown',   // o `ejecutar: async (args, ctx) => ...`
  esquema: { path: z.string() },
},
```

3. Implementar el comando en `powershell/modulos/documentos.ps1`:

```powershell
$global:Comandos['document_export_markdown'] = {
    param($idMensaje, $argumentos)
    # ...
    Send-Result $idMensaje @{ exported = $true }
}
```

Los parametros se llaman siempre `$idMensaje` y `$argumentos` (los antiguos
`$id` y `$a` se renombraron por legibilidad en toda la ronda de limpieza).

4. `npm run test:unitarios` valida la definicion; `npm run test:e2e` la
   ejercita contra Word.
