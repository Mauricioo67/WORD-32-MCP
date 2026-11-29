// Herramientas de tablas: Tablas y celdas.
// Cada entrada es un dato: el adaptador MCP la convierte en una herramienta.
import { z } from 'zod';

export const herramientas = [
  {
    nombre: 'table_insert',
    descripcion: 'Crea una tabla en la posición del cursor. style opcional (p. ej. "Table Grid").',
    comando: 'table_insert',
    esquema: { rows: z.number().int().min(1).max(200), cols: z.number().int().min(1).max(60), style: z.string().optional() },
  },
  {
    nombre: 'table_set_cell',
    descripcion: 'Escribe texto en una celda de la última tabla creada (o la indicada en table).',
    comando: 'table_set_cell',
    esquema: { table: z.number().int().min(1).optional(), row: z.number().int().min(1), col: z.number().int().min(1), text: z.string() },
  },
  {
    nombre: 'table_get',
    descripcion: 'Lee el contenido de una tabla del documento activo (por defecto la última).',
    comando: 'table_get',
    esquema: { table: z.number().int().min(1).optional() },
  },
  {
    nombre: 'table_delete',
    descripcion: 'Elimina una tabla del documento (por defecto la ultima).',
    comando: 'table_delete',
    esquema: { table: z.number().int().min(1).optional() },
  },
  {
    nombre: 'table_add_row',
    descripcion: 'Anade una fila a la tabla. beforeRow: posicion donde insertar (opcional, al final por defecto).',
    comando: 'table_add_row',
    esquema: { table: z.number().int().min(1).optional(), beforeRow: z.number().int().min(1).optional() },
  },
  {
    nombre: 'table_delete_row',
    descripcion: 'Elimina una fila de la tabla.',
    comando: 'table_delete_row',
    esquema: { table: z.number().int().min(1).optional(), row: z.number().int().min(1) },
  },
  {
    nombre: 'table_add_column',
    descripcion: 'Anade una columna a la tabla. beforeCol: posicion donde insertar (opcional, al final por defecto).',
    comando: 'table_add_column',
    esquema: { table: z.number().int().min(1).optional(), beforeCol: z.number().int().min(1).optional() },
  },
  {
    nombre: 'table_delete_column',
    descripcion: 'Elimina una columna de la tabla.',
    comando: 'table_delete_column',
    esquema: { table: z.number().int().min(1).optional(), col: z.number().int().min(1) },
  },
  {
    nombre: 'cell_merge',
    descripcion: 'Fusiona celdas en la tabla desde (row1,col1) hasta (row2,col2).',
    comando: 'cell_merge',
    esquema: { table: z.number().int().min(1).optional(), row1: z.number().int().min(1), col1: z.number().int().min(1), row2: z.number().int().min(1), col2: z.number().int().min(1) },
  },
  {
    nombre: 'cell_format',
    descripcion: 'Aplica formato a una celda: backgroundColor (#RRGGBB), alignment (left|center|right|justify), width, height, bold, italic, fontSize.',
    comando: 'cell_format',
    esquema: {
        table: z.number().int().min(1).optional(),
        row: z.number().int().min(1), col: z.number().int().min(1),
        backgroundColor: z.string().optional(), alignment: z.enum(['left','center','right','justify']).optional(),
        width: z.number().optional(), height: z.number().optional(),
        bold: z.boolean().optional(), italic: z.boolean().optional(), fontSize: z.number().optional(),
      },
  },
  {
    nombre: 'table_format',
    descripcion: 'Aplica formato a toda la tabla: borderStyle (none|single|double|dashed|dotted|thick), backgroundColor (#RRGGBB).',
    comando: 'table_format',
    esquema: {
        table: z.number().int().min(1).optional(),
        borderStyle: z.enum(['none','single','double','dashed','dotted','thick']).optional(),
        backgroundColor: z.string().optional(),
      },
  },
  {
    nombre: 'table_apa_format',
    descripcion: 'Aplica formato de tabla APA 7: elimina todos los bordes y traza solo las líneas horizontales estándar (superior, bajo el encabezado e inferior).',
    comando: 'table_apa_format',
    esquema: { table: z.number().int().min(1).optional() },
  },
  {
    nombre: 'cursor_after_last_table',
    descripcion: 'Coloca el cursor justo después de la última tabla del documento (útil para seguir escribiendo tras insertar una tabla).',
    comando: 'cursor_after_last_table',
    esquema: {},
  },
  {
    nombre: 'insert_formatted_paragraph',
    descripcion: 'Inserta un párrafo completo en un solo paso con estilo, bold/italic, alignment, firstLineIndent y leftIndent aplicados directamente. Mucho más rápido y fiable que combinar style_apply + text_insert + selection_font.',
    comando: 'insert_formatted_paragraph',
    esquema: {
        text: z.string(),
        style: z.string().optional(),
        bold: z.boolean().optional(),
        italic: z.boolean().optional(),
        alignment: z.enum(['left', 'center', 'right', 'justify']).optional(),
        firstLineIndent: z.number().optional(),
        leftIndent: z.number().optional(),
        newLine: z.boolean().optional().default(true),
      },
  },
  {
    nombre: 'paragraph_format_at_cursor',
    descripcion: 'Aplica formato de párrafo (alignment, firstLineIndent, leftIndent) al párrafo donde está el cursor, sin mover la selección.',
    comando: 'paragraph_format_at_cursor',
    esquema: {
        alignment: z.enum(['left', 'center', 'right', 'justify']).optional(),
        firstLineIndent: z.number().optional(),
        leftIndent: z.number().optional(),
      },
  },
  {
    nombre: 'header_page_number',
    descripcion: 'Limpia el encabezado primario de la sección 1, alinea a la derecha e inserta el campo de número de página (PAGE). Cumple APA 7 (número en la esquina superior derecha).',
    comando: 'header_page_number',
    esquema: {},
  },
  {
    nombre: 'table_sort',
    descripcion: 'Ordena las filas de una tabla por una columna. descending=true para orden descendente.',
    comando: 'table_sort',
    esquema: { column: z.number().int().min(1).optional(), descending: z.boolean().optional(), excludeHeader: z.boolean().optional(), table: z.number().int().min(1).optional() },
  },
  {
    nombre: 'text_to_table',
    descripcion: 'Convierte el texto seleccionado en una tabla usando un separador (por defecto tabulador).',
    comando: 'text_to_table',
    esquema: { rows: z.number().int().min(1), cols: z.number().int().min(1), separator: z.string().optional() },
  },
  {
    nombre: 'table_autofit',
    descripcion: 'Ajusta el ancho de las columnas de una tabla. mode: content (segun contenido), window (segun ventana), fixed (fijo).',
    comando: 'table_autofit',
    esquema: { mode: z.enum(['content', 'window', 'fixed']).optional(), table: z.number().int().min(1).optional() },
  },
];
