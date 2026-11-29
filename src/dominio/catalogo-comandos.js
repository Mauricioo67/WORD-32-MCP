/**
 * Traduccion entre el nombre publico de una herramienta MCP y el comando que
 * entiende el servidor PowerShell.
 *
 * La mayoria coincide; solo el ciclo de vida de la aplicacion usa nombres
 * distintos porque `launch`/`quit` son comandos del servidor, no de Word.
 */

/** @type {Readonly<Record<string, string>>} */
export const COMANDOS_CON_NOMBRE_DISTINTO = Object.freeze({
  word_launch: 'launch',
  word_quit: 'quit',
});

/**
 * Devuelve el comando PowerShell correspondiente a una herramienta MCP.
 * @param {string} nombreHerramienta
 * @returns {string}
 */
export function comandoPowerShell(nombreHerramienta) {
  return COMANDOS_CON_NOMBRE_DISTINTO[nombreHerramienta] ?? nombreHerramienta;
}
