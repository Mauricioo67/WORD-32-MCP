// Herramientas de lote: ejecucion de varias operaciones en una sola llamada.
// Cada entrada es un dato: el adaptador MCP la convierte en una herramienta.
import { z } from 'zod';

import { comandoPowerShell } from '../dominio/catalogo-comandos.js';

/**
 * Ejecuta operaciones en secuencia y devuelve el detalle de cada una.
 * @param {{ operations: Array<{ command: string, args?: object }>, stopOnError: boolean, atomic: boolean }} entrada
 * @param {{ ejecutar: (comando: string, argumentos?: object) => Promise<any> }} contexto
 */
async function ejecutarLote({ operations, stopOnError, atomic }, { ejecutar }) {
  let atomicoIniciado = false;
  if (atomic) {
    try {
      await ejecutar('undo_record_start', { name: 'MCP document_batch' });
      atomicoIniciado = true;
    } catch {
      atomicoIniciado = false;
    }
  }

  const resultados = [];
  let fallidos = 0;
  try {
    for (const [indice, operacion] of operations.entries()) {
      try {
        const datos = await ejecutar(comandoPowerShell(operacion.command), operacion.args || {});
        resultados.push({ index: indice, command: operacion.command, ok: true, data: datos });
      } catch (error) {
        fallidos++;
        resultados.push({
          index: indice,
          command: operacion.command,
          ok: false,
          error: error instanceof Error ? error.message : String(error),
        });
        if (stopOnError) break;
      }
    }
  } finally {
    if (atomicoIniciado) {
      try { await ejecutar('undo_record_end'); } catch { /* el lote ya termino */ }
    }
  }

  return {
    executed: resultados.length,
    succeeded: resultados.length - fallidos,
    failed: fallidos,
    atomic,
    atomicUndoAvailable: atomicoIniciado,
    results: resultados,
  };
}

export const herramientas = [
  {
    nombre: 'document_batch',
    descripcion: 'Ejecuta varias operaciones en una sola llamada. operations: [{command, args}] usando nombres de herramienta MCP. atomic=true agrupa todo en un solo registro de deshacer (un undo revierte el lote completo). stopOnError detiene al primer error. dryRun=true planifica sin ejecutar.',
    esquema: {
      operations: z.array(z.object({
        command: z.string(),
        args: z.record(z.any()).optional(),
      })).min(1).max(200),
      stopOnError: z.boolean().optional().default(false),
      atomic: z.boolean().optional().default(false),
      dryRun: z.boolean().optional().default(false),
    },
    ejecutar: async (argumentos, contexto) => {
      const { operations, dryRun } = argumentos;
      if (dryRun) {
        return {
          dryRun: true,
          planned: operations.length,
          operations: operations.map((operacion, indice) => ({
            index: indice,
            command: operacion.command,
            psCommand: comandoPowerShell(operacion.command),
            args: operacion.args || {},
          })),
        };
      }
      return ejecutarLote(argumentos, contexto);
    },
  },
  {
    nombre: 'document_snapshot',
    descripcion: 'Guarda una copia de seguridad del documento en path. Si ya estaba guardado, copia el archivo sin cambiar el documento activo; si no, lo guarda en esa ruta.',
    comando: 'document_snapshot',
    esquema: { path: z.string().optional() },
  },
  {
    nombre: 'undo_record_start',
    descripcion: 'Inicia un registro de deshacer personalizado. Todo lo que se ejecute hasta undo_record_end se revierte con un solo undo.',
    comando: 'undo_record_start',
    esquema: { name: z.string().optional() },
  },
  {
    nombre: 'undo_record_end',
    descripcion: 'Cierra el registro de deshacer personalizado abierto con undo_record_start.',
    comando: 'undo_record_end',
    esquema: {},
  },
  {
    nombre: 'undo_available',
    descripcion: 'Consulta cuantos pasos hay en el historial de deshacer del documento.',
    comando: 'undo_available',
    esquema: {},
  },
];
