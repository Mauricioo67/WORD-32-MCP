// Herramientas de analisis: Analisis del documento, revisiones y macros.
// Cada entrada es un dato: el adaptador MCP la convierte en una herramienta.
import { z } from 'zod';

export const herramientas = [
  {
    nombre: 'watermark_add',
    descripcion: 'Anade una marca de agua de texto al documento. fontSize y color opcionales.',
    comando: 'watermark_add',
    esquema: { text: z.string().optional(), fontSize: z.number().optional(), color: z.string().optional() },
  },
  {
    nombre: 'revision_track',
    descripcion: 'Activa o desactiva el control de cambios. track: true/false.',
    comando: 'revision_track',
    esquema: { track: z.boolean() },
  },
  {
    nombre: 'password_protect',
    descripcion: 'Protege el documento con contraseña.',
    comando: 'password_protect',
    esquema: { password: z.string()
      },
  },
  {
    nombre: 'macro_list',
    descripcion: 'Lista las macros VBA disponibles.',
    comando: 'macro_list',
    esquema: {},
  },
  {
    nombre: 'macro_run',
    descripcion:
      'Ejecuta una macro VBA por nombre. INSEGURO: una macro ejecuta codigo arbitrario en el equipo ' +
      '(borrar archivos, red, registro). Solo si conoces el origen: revisa si el documento abierto viene ' +
      'de una fuente no confiable antes de ejecutar nada.',
    comando: 'macro_run',
    esquema: { name: z.string() },
  },
  {
    nombre: 'find_all',
    descripcion: 'Devuelve todas las ocurrencias de un texto con su posicion (start/end). caseSensitive y wholeWord opcionales.',
    comando: 'find_all',
    esquema: { find: z.string(), caseSensitive: z.boolean().optional(), wholeWord: z.boolean().optional() },
  },
  {
    nombre: 'spell_check',
    descripcion: 'Revisa la ortografia del documento y devuelve los errores encontrados (hasta 100).',
    comando: 'spell_check',
    esquema: {},
  },
  {
    nombre: 'language_set',
    descripcion: 'Fija el idioma de revision. language: es|es-BO|es-AR|es-MX|es-CL|es-CO|es-PE|en|en-GB|pt-BR|fr|de|it. scope: document (default) o selection.',
    comando: 'language_set',
    esquema: { language: z.string(), scope: z.enum(['document', 'selection']).optional() },
  },
  {
    nombre: 'document_inspect',
    descripcion: 'Elimina datos personales y metadatos del documento (autor, empresa, ruta) antes de entregarlo.',
    comando: 'document_inspect',
    esquema: {},
  },
  {
    nombre: 'field_update_all',
    descripcion: 'Actualiza todos los campos del documento (indice de contenidos, numeros de pagina, campos dinamicos).',
    comando: 'field_update_all',
    esquema: {},
  },
  {
    nombre: 'document_activate',
    descripcion: 'Activa un documento abierto por name o por index (1-based).',
    comando: 'document_activate',
    esquema: { name: z.string().optional(), index: z.number().int().min(1).optional() },
  },
  {
    nombre: 'revision_list',
    descripcion: 'Lista las revisiones pendientes (control de cambios) con autor, tipo y texto.',
    comando: 'revision_list',
    esquema: {},
  },
  {
    nombre: 'revision_accept_all',
    descripcion: 'Acepta todas las revisiones pendientes.',
    comando: 'revision_accept_all',
    esquema: {},
  },
  {
    nombre: 'revision_reject_all',
    descripcion: 'Rechaza todas las revisiones pendientes.',
    comando: 'revision_reject_all',
    esquema: {},
  },
  {
    nombre: 'document_outline',
    descripcion: 'Devuelve la jerarquia de encabezados del documento (nivel, pagina y texto). Util para verificar la estructura IMRyD.',
    comando: 'document_outline',
    esquema: {},
  },
  {
    nombre: 'paragraph_list',
    descripcion: 'Audita los parrafos: estilo, nivel de esquema, alineacion, sangrias e interlineado. from/limit/ includeText opcionales.',
    comando: 'paragraph_list',
    esquema: {
        from: z.number().int().min(1).optional(),
        limit: z.number().int().min(1).max(2000).optional(),
        includeText: z.boolean().optional(),
      },
  },
  {
    nombre: 'page_get_text',
    descripcion: 'Extrae el texto de un rango de paginas (fromPage, toPage).',
    comando: 'page_get_text',
    esquema: { fromPage: z.number().int().min(1), toPage: z.number().int().min(1).optional(), maxLength: z.number().int().min(1).optional() },
  },
  {
    nombre: 'readability_stats',
    descripcion: 'Estadisticas de legibilidad del documento (Flesch, Flesch-Kincaid, palabras, oraciones).',
    comando: 'readability_stats',
    esquema: {},
  },
  {
    nombre: 'document_compare',
    descripcion: 'Compara el documento activo con otro archivo y devuelve el numero de cambios detectados.',
    comando: 'document_compare',
    esquema: { path: z.string(), granularity: z.enum(['word', 'char']).optional() },
  },
  {
    nombre: 'autocorrect_set',
    descripcion: 'Activa o desactiva el corrector automatico de Word. Recomendado enable=false antes de escribir texto academico (citas, comillas, anos).',
    comando: 'autocorrect_set',
    esquema: { enable: z.boolean() },
  },
  {
    nombre: 'header_format',
    descripcion: 'Configura la numeracion de pagina: numberStyle (arabic|upperRoman|lowerRoman|upperLetter|lowerLetter), restart, start, alignment, differentFirstPage, section.',
    comando: 'header_format',
    esquema: {
        section: z.number().int().min(1).optional(),
        numberStyle: z.enum(['arabic', 'upperRoman', 'lowerRoman', 'upperLetter', 'lowerLetter']).optional(),
        restart: z.boolean().optional(),
        start: z.number().int().min(1).optional(),
        alignment: z.enum(['left', 'center', 'right']).optional(),
        differentFirstPage: z.boolean().optional(),
      },
  },
];
