// Herramientas de contenido: Hipervinculos, comentarios y contenido.
// Cada entrada es un dato: el adaptador MCP la convierte en una herramienta.
import { z } from 'zod';

export const herramientas = [
  {
    nombre: 'comment_add',
    descripcion: 'Anade un comentario en la posicion del cursor.',
    comando: 'comment_add',
    esquema: { text: z.string() },
  },
  {
    nombre: 'comment_list',
    descripcion: 'Lista todos los comentarios del documento.',
    comando: 'comment_list',
    esquema: {},
  },
  {
    nombre: 'comment_delete',
    descripcion: 'Elimina un comentario por indice, o todos si no se especifica indice.',
    comando: 'comment_delete',
    esquema: { index: z.number().int().min(1).optional() },
  },
  {
    nombre: 'hyperlink_add',
    descripcion: 'Inserta un enlace en la posicion del cursor.',
    comando: 'hyperlink_add',
    esquema: { url: z.string(), text: z.string().optional() },
  },
  {
    nombre: 'field_insert',
    descripcion: 'Inserta un campo: date, page, pages, filename, author, title, time, toc, o un campo personalizado con code.',
    comando: 'field_insert',
    esquema: { type: z.enum(['date','page','pages','filename','author','title','time','toc']).optional(), code: z.string().optional() },
  },
  {
    nombre: 'hyperlink_list',
    descripcion: 'Lista los hipervinculos del documento.',
    comando: 'hyperlink_list',
    esquema: {},
  },
  {
    nombre: 'hyperlink_remove',
    descripcion: 'Elimina un hipervinculo por indice o por direccion (address).',
    comando: 'hyperlink_remove',
    esquema: { index: z.number().int().min(1).optional(), address: z.string().optional() },
  },
];
