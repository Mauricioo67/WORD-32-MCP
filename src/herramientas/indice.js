/**
 * Index de herramientas por dominio.
 *
 * Para agregar un dominio nuevo, basta con agregar una entrada aquí y
 * el servidor registrará automáticamente las herramientas.
 */
import { herramientas as documentos } from './documentos.js';
import { herramientas as texto } from './texto.js';
import { herramientas as formato } from './formato.js';
import { herramientas as tablas } from './tablas.js';
import { herramientas as imagenes } from './imagenes.js';
import { herramientas as indices } from './indices.js';
import { herramientas as academicas } from './academicas.js';
import { herramientas as analisis } from './analisis.js';
import { herramientas as contenido } from './contenido.js';
import { herramientas as edicion } from './edicion.js';
import { herramientas as lote } from './lote.js';
import { herramientas as referencias } from './referencias.js';
import { herramientas as diagnosticos } from './diagnosticos.js';
import { herramientas as aplicacion } from './aplicacion.js';

/**
 * Módulos de herramientas indexados por dominio.
 * Cada módulo exporta un array de herramientas.
 */
export const MODULOS = Object.freeze({
  aplicacion,
  documentos,
  texto,
  formato,
  tablas,
  imagenes,
  indices,
  academicas,
  analisis,
  contenido,
  edicion,
  lote,
  referencias,
  diagnosticos,
});

/**
 * Lista plana de todas las herramientas del servidor.
 */
export const todasLasHerramientas = Object.values(MODULOS).flat();

export default todasLasHerramientas;
