/**
 * Resolución de rutas de archivo.
 *
 * El agente que invoca al servidor trabaja en su propia carpeta: cualquier
 * ruta relativa que envíe (`informe.docx`, `salidas/informe.docx`) se resuelve
 * contra el directorio desde donde se arrancó el servidor, de modo que el
 * archivo aparezca en la carpeta del agente, sin importar en qué directorio
 * absoluto caiga el proceso de Word.
 *
 * Solo depende de `node:path`: puede probarse sin disco ni Word.
 */
import path from 'node:path';

/**
 * Convierte una ruta (relativa o absoluta) en absoluta contra `base`.
 * Una ruta absoluta se devuelve normalizada; una cadena vacía o no-string
 * se devuelve tal cual para que el validador del comando decida.
 *
 * @param {string} ruta Ruta recibida del agente.
 * @param {string} [base] Directorio contra el que se resuelve la relativa.
 *        Por defecto, el directorio de trabajo actual del servidor.
 * @returns {string}
 */
export function resolverRuta(ruta, base = process.cwd()) {
  if (typeof ruta !== 'string' || ruta.trim() === '') return ruta;
  return path.resolve(base, ruta.trim());
}