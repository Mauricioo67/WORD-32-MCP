// Herramientas de aplicación: word_launch y word_quit.
// Cada entrada es un dato: el nivel de aplicación decide qué ejecutar.

import { z } from 'zod';

export const herramientas = [
  {
    nombre: 'word_launch',
    descripcion:
      'Abre Microsoft Word en pantalla y devuelve información de la aplicación y del documento actual. Por defecto visible=true para que puedas verlo. Si Word ya está abierto, lo usa y no lo abre de nuevo.',
    comando: 'launch',
    esquema: {
      visible: z.boolean().optional(),
    },
  },
  {
    nombre: 'word_quit',
    descripcion:
      'Cierra Microsoft Word. save=true guarda antes todos los documentos abiertos. ' +
      'Si hay documentos con cambios sin guardar, no cierra nada y pide decidir: ' +
      'forzar=true los descarta y cierra, save=true los guarda y cierra.',
    comando: 'quit',
    esquema: {
      save: z.boolean().optional(),
      forzar: z.boolean().optional(),
    },
  },
  {
    nombre: 'window_state',
    descripcion: 'Consulta o controla el estado de la ventana de Word: normal | minimized | maximized y su visibilidad.',
    comando: 'window_state',
    esquema: {
      state: z.enum(['normal', 'minimized', 'maximized']).optional(),
      visible: z.boolean().optional(),
    },
  },
  {
    nombre: 'view_mode',
    descripcion: 'Controla la vista de Word: mode (print|normal|outline|web|reading|preview|master), zoom (10-500), rulers, formattingMarks.',
    comando: 'view_mode',
    esquema: {
      mode: z.enum(['print', 'normal', 'outline', 'web', 'reading', 'preview', 'master']).optional(),
      zoom: z.number().int().min(10).max(500).optional(),
      rulers: z.boolean().optional(),
      formattingMarks: z.boolean().optional(),
    },
  },
  {
    nombre: 'document_scroll',
    descripcion: 'Desplaza la vista del documento activo en pantalla. direction: up|down, kind: small (lineas) | large (paginas).',
    comando: 'document_scroll',
    esquema: {
      direction: z.enum(['up', 'down']),
      amount: z.number().int().min(1).max(50).optional().default(1),
      kind: z.enum(['small', 'large']).optional().default('small'),
    },
  },
  {
    nombre: 'kill_word',
    descripcion: 'Cierra todas las instancias de WINWORD.EXE (limpia procesos huerfanos).',
    comando: 'kill_word',
    esquema: {},
  },
];
