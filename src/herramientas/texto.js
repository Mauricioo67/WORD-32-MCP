// Herramientas de texto: Texto y seleccion: escribir, buscar y mover el cursor.
// Cada entrada es un dato: el adaptador MCP la convierte en una herramienta.
import { z } from 'zod';

export const herramientas = [
  {
    nombre: 'selection_get_text',
    descripcion: 'Devuelve el texto actualmente seleccionado.',
    comando: 'selection_get_text',
    esquema: {},
  },
  {
    nombre: 'selection_select_all',
    descripcion: 'Selecciona todo el contenido del documento.',
    comando: 'selection_select_all',
    esquema: {},
  },
  {
    nombre: 'selection_get_info',
    descripcion: 'Devuelve la posición del cursor: página, sección, rango de selección.',
    comando: 'selection_get_info',
    esquema: {},
  },
  {
    nombre: 'selection_move',
    descripcion: 'Mueve el cursor. direction: up|down|left|right|forward|back|home|end. unit: character|word|line|paragraph|page|sentence|section|column|row|cell. extend=true amplía la selección.',
    comando: 'selection_move',
    esquema: {
        direction: z.enum(['up', 'down', 'left', 'right', 'forward', 'back', 'home', 'end']),
        unit: z.enum(['character', 'word', 'sentence', 'paragraph', 'line', 'screen', 'page', 'section', 'column', 'row', 'cell']).optional().default('character'),
        count: z.number().int().min(1).max(1000).optional().default(1),
        extend: z.boolean().optional().default(false),
      },
  },
  {
    nombre: 'selection_go_to',
    descripcion: 'Salta el cursor a una página o línea concreta, o a un marcador.',
    comando: 'selection_go_to',
    esquema: {
        what: z.enum(['page', 'line', 'bookmark']),
        which: z.number().int().min(1).optional(),
        count: z.number().int().min(1).optional().default(1),
        name: z.string().optional(),
      },
  },
  {
    nombre: 'text_insert',
    descripcion: 'Escribe texto en la posición del cursor. newLine=true añade un salto de párrafo al final.',
    comando: 'text_insert',
    esquema: { text: z.string(), newLine: z.boolean().optional().default(false) },
  },
  {
    nombre: 'text_insert_paragraph',
    descripcion: 'Escribe un párrafo completo (texto + salto de línea) en la posición del cursor.',
    comando: 'text_insert_paragraph',
    esquema: { text: z.string() },
  },
  {
    nombre: 'text_find_replace',
    descripcion: 'Busca y reemplaza texto en todo el documento. matchCase, wholeWord y wildcards opcionales (wildcards usa sintaxis de Word, p. ej. "<[a-z]{4}>").',
    comando: 'text_find_replace',
    esquema: {
        find: z.string(),
        replace: z.string(),
        matchCase: z.boolean().optional().default(false),
        wholeWord: z.boolean().optional().default(false),
        wildcards: z.boolean().optional().default(false),
      },
  },
];
