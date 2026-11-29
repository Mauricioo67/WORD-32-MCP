// Herramientas de edicion: Deshacer, rehacer y portapapeles.
// Cada entrada es un dato: el adaptador MCP la convierte en una herramienta.
import { z } from 'zod';

export const herramientas = [
  {
    nombre: 'undo',
    descripcion: 'Deshace la ultima accion (o N acciones).',
    comando: 'undo',
    esquema: { count: z.number().int().min(1).max(100).optional().default(1) },
  },
  {
    nombre: 'redo',
    descripcion: 'Rehace la ultima accion deshecha (o N acciones).',
    comando: 'redo',
    esquema: { count: z.number().int().min(1).max(100).optional().default(1) },
  },
  {
    nombre: 'selection_copy',
    descripcion: 'Copia la seleccion al portapapeles.',
    comando: 'selection_copy',
    esquema: {},
  },
  {
    nombre: 'selection_cut',
    descripcion: 'Corta la seleccion al portapapeles.',
    comando: 'selection_cut',
    esquema: {},
  },
  {
    nombre: 'selection_paste',
    descripcion: 'Pega el contenido del portapapeles en la posicion del cursor.',
    comando: 'selection_paste',
    esquema: {},
  },
  {
    nombre: 'selection_delete',
    descripcion: 'Borra la seleccion actual.',
    comando: 'selection_delete',
    esquema: {},
  },
  {
    nombre: 'find_next',
    descripcion: 'Busca la siguiente ocurrencia de texto desde la posicion del cursor.',
    comando: 'find_next',
    esquema: { find: z.string(), matchCase: z.boolean().optional().default(false), forward: z.boolean().optional().default(true) },
  },
  {
    nombre: 'find_previous',
    descripcion: 'Busca la ocurrencia anterior de texto desde la posicion del cursor.',
    comando: 'find_previous',
    esquema: { find: z.string(), matchCase: z.boolean().optional().default(false) },
  },
];
