/**
 * Punto de entrada del servidor MCP de Word.
 *
 * Solo se ocupa del arranque: construye el servidor por composicion, lo conecta
 * al transporte stdio y cierra Word al recibir una senal.
 */
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';

import { construirServidor } from './infraestructura/composicion.js';

const { servidor, puerto } = construirServidor();

const transporte = new StdioServerTransport();
await servidor.connect(transporte);

/**
 * Cierra Word y el proceso del puente antes de salir.
 * @param {string} senal
 */
async function cerrarYsalir(senal) {
  try {
    await puerto.cerrar();
  } catch {
    // Salir siempre: un fallo al cerrar no debe dejar el proceso colgado.
  }
  process.exit(senal === 'SIGINT' ? 130 : 0);
}

process.on('SIGINT', () => { void cerrarYsalir('SIGINT'); });
process.on('SIGTERM', () => { void cerrarYsalir('SIGTERM'); });
