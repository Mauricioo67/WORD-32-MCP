// Herramientas de indices: Indices, listas, campos y marcadores.
// Cada entrada es un dato: el adaptador MCP la convierte en una herramienta.
import { z } from 'zod';

export const herramientas = [
  {
    nombre: 'toc_insert',
    descripcion: 'Inserta un índice de contenidos (Table of Contents). title: título del índice, position: "start" para insertar al inicio, upperLevel/lowerLevel: niveles (1-9).',
    comando: 'toc_insert',
    esquema: {
        title: z.string().optional(),
        position: z.enum(['start', 'cursor']).optional().default('cursor'),
        upperLevel: z.number().int().min(1).max(9).optional().default(3),
        lowerLevel: z.number().int().min(1).max(9).optional().default(1),
      },
  },
  {
    nombre: 'toc_update',
    descripcion: 'Actualiza todos los índices de contenidos y listas de figuras del documento.',
    comando: 'toc_update',
    esquema: {},
  },
  {
    nombre: 'list_insert',
    descripcion: 'Inserta una lista: bullet (viñetas), number (numerada) o outline (esquema).',
    comando: 'list_insert',
    esquema: { type: z.enum(['bullet', 'number', 'outline']).optional().default('bullet') },
  },
  {
    nombre: 'list_indent',
    descripcion: 'Aumenta la sangría de la lista actual.',
    comando: 'list_indent',
    esquema: {},
  },
  {
    nombre: 'list_outdent',
    descripcion: 'Reduce la sangría de la lista actual.',
    comando: 'list_outdent',
    esquema: {},
  },
  {
    nombre: 'bookmark_insert',
    descripcion: 'Inserta un marcador (bookmark) en la posición del cursor.',
    comando: 'bookmark_insert',
    esquema: { name: z.string() },
  },
  {
    nombre: 'bookmark_exists',
    descripcion: 'Verifica si un marcador existe en el documento.',
    comando: 'bookmark_exists',
    esquema: { name: z.string() },
  },
  {
    nombre: 'section_break',
    descripcion: 'Inserta un salto de sección. type: "new_page" (nueva página) o "continuous" (continua).',
    comando: 'section_break',
    esquema: { type: z.enum(['new_page', 'continuous']).optional().default('new_page') },
  },
];
