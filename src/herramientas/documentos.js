// Herramientas de documentos: Documentos: crear, abrir, guardar, propiedades y comparacion.
// Cada entrada es un dato: el adaptador MCP la convierte en una herramienta.
// Los nombres de archivo que no sean rutas absolutas se resuelven contra el
// directorio desde donde se ejecutó el servidor (process.cwd()), porque es
// donde espera trabajar el agente que lo invocó.
import { z } from 'zod';

export const herramientas = [
  {
    nombre: 'document_create',
    descripcion: 'Crea un documento nuevo en blanco y lo activa. Si no se da nombre, Word lo guarda en el directorio desde donde se ejecutó el servidor y lo denomina Documento1, Documento2, etc.; si se pasa un nombre o ruta relativa, se guarda ahí con ese nombre.',
    comando: 'document_create',
    esquema: { path: z.string().optional() },
  },
  {
    nombre: 'document_open',
    descripcion: 'Abre un documento de Word existente. path puede ser absoluta o relativa a donde se ejecuta el servidor; timeoutMs opcional para archivos grandes.',
    comando: 'document_open',
    esquema: { path: z.string() },
  },
  {
    nombre: 'document_save',
    descripcion: 'Guarda el documento activo. path (opcional) + extensión define el formato (.docx, .doc, .pdf, .txt, .rtf, .html). Si es relativa, se guarda donde se ejecuta el servidor. timeoutMs opcional para exportaciones lentas.',
    comando: 'document_save',
    esquema: { path: z.string().optional() },
  },
  {
    nombre: 'document_close',
    descripcion: 'Cierra el documento activo. save=true guarda los cambios.',
    comando: 'document_close',
    esquema: { save: z.boolean().optional().default(false) },
  },
  {
    nombre: 'document_list',
    descripcion: 'Lista los documentos abiertos con su nombre, ruta y tamaño.',
    comando: 'document_list',
    esquema: {},
  },
  {
    nombre: 'document_info',
    descripcion: 'Devuelve estadísticas del documento activo: páginas, palabras, caracteres, tablas, imágenes, secciones.',
    comando: 'document_info',
    esquema: {},
  },
  {
    nombre: 'document_get_text',
    descripcion: 'Obtiene todo el texto del documento activo (maxLength limita la respuesta).',
    comando: 'document_get_text',
    esquema: { maxLength: z.number().int().positive().optional() },
  },
  {
    nombre: 'document_set_text',
    descripcion: 'Reemplaza todo el contenido del documento activo con el texto dado.',
    comando: 'document_set_text',
    esquema: { text: z.string() },
  },
  {
    nombre: 'document_headers_footers',
    descripcion: 'Define el texto del encabezado y/o pie de página de la primera sección.',
    comando: 'document_headers_footers',
    esquema: { header: z.string().optional(), footer: z.string().optional() },
  },
  {
    nombre: 'document_print',
    descripcion: 'Imprime el documento activo. fromPage/toPage para rangos especificos. timeoutMs opcional.',
    comando: 'document_print',
    esquema: { fromPage: z.number().int().min(1).optional(), toPage: z.number().int().min(1).optional() },
  },
  {
    nombre: 'document_properties',
    descripcion: 'Lee o escribe metadatos del documento: title, author, subject, keywords.',
    comando: 'document_properties',
    esquema: { title: z.string().optional(), author: z.string().optional(), subject: z.string().optional(), keywords: z.string().optional() },
  },
  {
    nombre: 'page_setup',
    descripcion: 'Configura la pagina: orientation (portrait|landscape), marginTop/Bottom/Left/Right (en puntos).',
    comando: 'page_setup',
    esquema: {
        orientation: z.enum(['portrait','landscape']).optional(),
        marginTop: z.number().optional(), marginBottom: z.number().optional(),
        marginLeft: z.number().optional(), marginRight: z.number().optional(),
      },
  },
  {
    nombre: 'document_new_from_template',
    descripcion: 'Crea un documento nuevo desde una plantilla (.dotx, .dot). path puede ser absoluta o relativa a donde se ejecuta el servidor.',
    comando: 'document_new_from_template',
    esquema: { path: z.string() },
  },
];
