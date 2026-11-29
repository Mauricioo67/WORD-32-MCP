/**
 * Formato de las respuestas que se devuelven al cliente MCP.
 * Vive en el dominio porque define el contrato visible, no el transporte.
 */

/**
 * Convierte datos de Word en el contenido textual de una respuesta MCP.
 * @param {unknown} datos
 * @returns {{ content: Array<{ type: 'text', text: string }> }}
 */
export function respuestaExitosa(datos) {
  return {
    content: [{ type: 'text', text: JSON.stringify(datos, null, 2) }],
  };
}

/**
 * Convierte un error en una respuesta MCP fallida, conservando su codigo.
 * @param {unknown} error
 * @returns {{ isError: true, content: Array<{ type: 'text', text: string }> }}
 */
export function respuestaDeError(error) {
  const mensaje = error instanceof Error ? error.message : String(error);
  const codigo = error && typeof error === 'object' && 'codigo' in error ? error.codigo : null;
  const etiqueta = codigo ? ` [${codigo}]` : '';
  return {
    isError: true,
    content: [{ type: 'text', text: `Error${etiqueta}: ${mensaje}` }],
  };
}
