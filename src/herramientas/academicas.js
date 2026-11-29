// Herramientas de academicas: Herramientas academicas: citas, bibliografia y notas.
// Cada entrada es un dato: el adaptador MCP la convierte en una herramienta.
import { z } from 'zod';

export const herramientas = [
  {
    nombre: 'footnote_insert',
    descripcion: 'Inserta una nota al pie en la posicion del cursor.',
    comando: 'footnote_insert',
    esquema: { text: z.string() },
  },
  {
    nombre: 'footnote_list',
    descripcion: 'Lista todas las notas al pie del documento con su indice y texto.',
    comando: 'footnote_list',
    esquema: {},
  },
  {
    nombre: 'footnote_delete',
    descripcion: 'Elimina la nota al pie indicada por su indice.',
    comando: 'footnote_delete',
    esquema: { index: z.number().int().min(1) },
  },
  {
    nombre: 'source_add',
    descripcion: 'Registra una fuente en el gestor de citas de Word. xml: fuente en formato XML de Word (b:Source).',
    comando: 'source_add',
    esquema: { tag: z.string(), xml: z.string() },
  },
  {
    nombre: 'source_list',
    descripcion: 'Lista las fuentes registradas en el gestor de citas de Word.',
    comando: 'source_list',
    esquema: {},
  },
  {
    nombre: 'citation_insert',
    descripcion: 'Inserta una cita en el cursor usando una fuente registrada (campo CITATION).',
    comando: 'citation_insert',
    esquema: { tag: z.string() },
  },
  {
    nombre: 'bibliography_insert',
    descripcion: 'Inserta la bibliografia automatica al final del documento (campo BIBLIOGRAPHY).',
    comando: 'bibliography_insert',
    esquema: { style: z.string().optional() },
  },
];
