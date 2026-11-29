# Empezar aquí

Este archivo es un índice corto. El estado técnico completo está en
[`SESSION_HANDOFF.md`](SESSION_HANDOFF.md) y el diseño en
[`ARQUITECTURA.md`](ARQUITECTURA.md).

## Estado actual (v2.0, reescritura por capas)

El servidor MCP funciona con la arquitectura por capas descrita en
[`ARQUITECTURA.md`](ARQUITECTURA.md). La causa original del fallo ("no encuentra
el COM de Word") era la arquitectura: Word está instalado en **32 bits** y se
lanzaba un **PowerShell de 64 bits**, que falla con
`TYPE_E_CANTLOADLIBRARY (0x80029C4A)`. El módulo
`src/infraestructura/resolvedor-powershell.js` detecta la arquitectura real de
`WINWORD.EXE` y elige el PowerShell correcto.

**Pendientes concretos:** [`../faltante.md`](../faltante.md) (lo que falta, con
comandos para retomar).

## Documentación

| Archivo | Contenido |
|---|---|
| [`ARQUITECTURA.md`](ARQUITECTURA.md) | Diseño por capas: dominio, aplicación, infraestructura, herramientas |
| [`SESSION_HANDOFF.md`](SESSION_HANDOFF.md) | Causa raíz, cambios y pruebas ejecutadas |
| [`../faltante.md`](../faltante.md) | Qué queda por hacer y cómo retomarlo |
| [`DIAGNOSE.md`](DIAGNOSE.md) | Procedimiento de diagnóstico y errores ya resueltos |

> `PROGRESS_STATE.md` y `SIGNOFF_PROGRESS.md` describían el estado anterior al
> arreglo de 32 bits; se conservan solo como referencia histórica en
> [`../archive/`](../archive/).

## Comandos rápidos

```bash
npm run lint             # ESLint (errores y codigo muerto)
npm run diagnose         # arquitectura de Word/PowerShell + prueba real de COM
npm run test:unitarios   # pruebas unitarias, sin Word
npm run test:cobertura   # métricas de cobertura
npm run test:bridge      # puente directo
npm run test:resilience  # arquitectura + recuperación tras matar el proceso
npm run test:entornos    # Word de 64 bits y equipo sin Word
npm test                 # flujo completo en Word (genera DOCX y PDF)
```

Si `npm run diagnose` dice `PARCIAL (el objeto existe pero Word no responde)`, el
intérprete de PowerShell y Word tienen arquitecturas distintas: es el fallo
original, visto desde el otro lado.
