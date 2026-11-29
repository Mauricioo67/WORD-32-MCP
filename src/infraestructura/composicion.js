/**
 * Composición de inicio: une el registro, el puente, el caso de
 * uso y el adaptador MCP.
 *
 * No contiene lógica nueva: solo decide cómo se instalan las dependencias.
 *
 * Acepta un `puerto` ya construido (para pruebas) o lo crea con el resolvedor
 * real automático (para producción). El resolvedor se encarga de detectar
 * automáticamente la arquitectura de Word y elegir el PowerShell correcto.
 *
 * Directorio de trabajo: el servidor se basa en el directorio desde donde se
 * ejecutó `node` (process.cwd()) para que un agente pueda escribir archivos
 * relativos como `documento_temp.docx` y Word los resuelva contra esa misma
 * carpeta. Los comandos que tocan el sistema de archivos normalizan estos
 * nombres en el servidor PowerShell antes de abrir o guardar; los comandos
 * que solo pasan la cadena al cliente (document_get_text, document_info, …)
 * no tocan el disco y por eso no dependen del CWD.
 */
import { PuentePowershell } from './puente-powershell.js';
import { RegistroHerramientas } from '../aplicacion/registro-herramientas.js';
import { crearEjecutarHerramienta } from '../aplicacion/ejecutar-herramienta.js';
import { todasLasHerramientas } from '../herramientas/indice.js';
import { crearServidorMcp } from './adaptador-mcp.js';

const IDENTIDAD = Object.freeze({
  nombre: 'word-mcp',
  version: '2.0.0',
  instrucciones:
    'Controla Microsoft Word en Windows por COM desde un servidor MCP. ' +
    'Abre y cierra Word explícitamente y trabaja con documentos reales: abre, guarda, inserta texto, tablas, imágenes, encabezados, estilos, numeración. Las rutas relativas de archivo se resuelven en el directorio desde donde se arrancó el servidor.',
});

/**
 * Soporte para pruebas: permite inyectar puerto y registro ya construidos.
 */
export function construirServidor({ puerto: puertoInyectado, registro: registroInyectado } = {}) {
  const registro = registroInyectado ?? new RegistroHerramientas();

  if (!registroInyectado) {
    // Un solo origen: el indice de herramientas. Listar aqui los modulos a mano
    // hizo que cinco dominios (imagenes, academicas, contenido, edicion y
    // referencias) no se registraran nunca y el servidor respondiera
    // "Herramienta desconocida" en produccion.
    registro.definirTodas(todasLasHerramientas);
  }

  const puerto =
    puertoInyectado ??
    new PuentePowershell();

  const ejecutarHerramienta = crearEjecutarHerramienta({
    registro,
    ejecutar: (comando, argumentos) => puerto.ejecutar(comando, argumentos),
    puerto,
  });

  const servidorMcp = crearServidorMcp({
    registro,
    ejecutarHerramienta,
    identidad: IDENTIDAD,
  });

  return { servidor: servidorMcp, registro, puerto, ejecutarHerramienta };
}
