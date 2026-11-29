// Herramientas de referencias: Referencias cruzadas e indices de tablas y figuras.
// Cada entrada es un dato: el adaptador MCP la convierte en una herramienta.
import { z } from 'zod';

export const herramientas = [
  {
    nombre: 'cross_reference_list',
    descripcion: 'Lista los epigrafes (Tabla/Figura) del documento y los marcadores disponibles como destino de referencias cruzadas.',
    comando: 'cross_reference_list',
    esquema: {},
  },
  {
    nombre: 'cross_reference_insert',
    descripcion: 'Inserta una referencia cruzada al cursor: mode "reference" (numero), "page" (pagina) o "text". target: texto del epigrafe, o bookmark explicito.',
    comando: 'cross_reference_insert',
    esquema: {
        mode: z.enum(['reference', 'page', 'text']).optional().default('reference'),
        target: z.string().optional(),
        bookmark: z.string().optional(),
      },
  },
  {
    nombre: 'table_of_figures',
    descripcion: 'Inserta un indice de tablas o figuras a partir de los epigrafes. label: Tabla o Figura. title opcional.',
    comando: 'table_of_figures',
    esquema: { label: z.string().optional().default('Tabla'), title: z.string().optional() },
  },
];
