// Herramientas de imagenes: Imagenes, formas, graficos y accesibilidad.
// Cada entrada es un dato: el adaptador MCP la convierte en una herramienta.
import { z } from 'zod';

export const herramientas = [
  {
    nombre: 'image_insert',
    descripcion: 'Inserta una imagen en la posición del cursor. width y height opcionales en puntos.',
    comando: 'image_insert',
    esquema: { path: z.string(), width: z.number().min(1).optional(), height: z.number().min(1).optional() },
  },
  {
    nombre: 'shape_insert',
    descripcion: 'Inserta una forma: rectangle, oval, line. Opcional: width, height, left, top, fillColor, text.',
    comando: 'shape_insert',
    esquema: {
        shapeType: z.enum(['rectangle','oval','line']).optional().default('rectangle'),
        width: z.number().optional(), height: z.number().optional(),
        left: z.number().optional(), top: z.number().optional(),
        fillColor: z.string().optional(), text: z.string().optional(),
      },
  },
  {
    nombre: 'image_move',
    descripcion: 'Mueve o redimensiona una imagen por indice.',
    comando: 'image_move',
    esquema: { index: z.number().int().min(1).optional(), left: z.number().optional(), top: z.number().optional(), width: z.number().optional(), height: z.number().optional() },
  },
  {
    nombre: 'chart_insert',
    descripcion: 'Inserta un grafico nativo de Word con datos. type: column|bar|line|pie|area|doughnut|scatter|radar. categories: etiquetas del eje X. series: [{name, values}]. title opcional.',
    comando: 'chart_insert',
    esquema: {
        type: z.enum(['column', 'bar', 'line', 'pie', 'area', 'doughnut', 'scatter', 'radar']).optional(),
        categories: z.array(z.string()).min(1),
        series: z.array(z.object({ name: z.string(), values: z.array(z.number()) })).min(1),
        title: z.string().optional(),
      },
  },
  {
    nombre: 'image_list',
    descripcion: 'Lista las imagenes del documento (en linea y flotantes) con tamaño y texto alternativo.',
    comando: 'image_list',
    esquema: {},
  },
  {
    nombre: 'image_delete',
    descripcion: 'Elimina una imagen por indice. floating=true para imagenes flotantes.',
    comando: 'image_delete',
    esquema: { index: z.number().int().min(1), floating: z.boolean().optional() },
  },
  {
    nombre: 'alt_text_set',
    descripcion: 'Fija el texto alternativo de las imagenes (accesibilidad y APA 7). Sin index, se aplica a todas.',
    comando: 'alt_text_set',
    esquema: { text: z.string(), index: z.number().int().min(1).optional(), floating: z.boolean().optional() },
  },
  {
    nombre: 'caption_insert',
    descripcion: 'Inserta un epigrafe numerado (Tabla 1, Figura 1) con titulo. label: Tabla o Figura.',
    comando: 'caption_insert',
    esquema: { label: z.enum(['Tabla', 'Figura']).optional(), text: z.string() },
  },
  {
    nombre: 'document_merge',
    descripcion: 'Inserta el contenido de otro documento (.docx) al final del documento activo.',
    comando: 'document_merge',
    esquema: { path: z.string() },
  },
];
