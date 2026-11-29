/**
 * Adaptador de entrada: publica el registro de herramientas en un servidor MCP.
 *
 * Es el unico archivo que conoce el SDK de MCP. El registro y las herramientas
 * no saben que existe.
 */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';

import { respuestaDeError, respuestaExitosa } from '../dominio/resultado.js';

/**
 * Espera propia por llamada, en milisegundos. El puente la acepta en cualquier
 * comando, asi que se declara una sola vez aqui en vez de repetirla en cada
 * herramienta (estaba copiada en cuatro esquemas y faltaba en el resto).
 */
const TIMEOUT_MS = z.number().int().min(1000).max(900000).optional();

/**
 * Publica cada definicion del registro como herramienta de un servidor dado.
 * Recibe cualquier objeto con `registerTool(...)`, lo que permite probarlo sin SDK.
 *
 * Se usa `registerTool` (la API actual) y no `tool()` (deprecada en el SDK),
 * porque el esquema se envuelve en `z.strictObject` a proposito: anuncia
 * `additionalProperties: false` —lo que esperan los clientes— y hace que la
 * validacion del servidor y el esquema publicado digan lo mismo. Sin eso, un
 * argumento mal escrito se descartaria en silencio y el agente crearia que su
 * parametro se aplico. Las herramientas con logica propia no reciben
 * `timeoutMs`: no tocan el puente de Word.
 * @param {{ registerTool: (nombre: string, config: { description?: string, inputSchema?: object }, manejador: Function) => void }} servidor
 * @param {import('../aplicacion/registro-herramientas.js').RegistroHerramientas} registro
 * @param {(nombre: string, argumentos?: object) => Promise<any>} ejecutarHerramienta
 * @returns {void}
 */
export function publicarHerramientas(servidor, registro, ejecutarHerramienta) {
  for (const definicion of registro.listar()) {
    const esquema = { ...definicion.esquema };
    if (typeof definicion.comando === 'string') esquema.timeoutMs = TIMEOUT_MS;

    servidor.registerTool(
      definicion.nombre,
      {
        description: definicion.descripcion,
        inputSchema: z.strictObject(esquema),
      },
      async (argumentos) => {
        try {
          const datos = await ejecutarHerramienta(definicion.nombre, argumentos);
          return respuestaExitosa(datos);
        } catch (error) {
          return respuestaDeError(error);
        }
      }
    );
  }
}

/**
 * Crea un servidor MCP con todas las herramientas del registro.
 * @param {object} dependencias
 * @param {import('../aplicacion/registro-herramientas.js').RegistroHerramientas} dependencias.registro
 * @param {(nombre: string, argumentos?: object) => Promise<any>} dependencias.ejecutarHerramienta
 * @param {{ nombre: string, version: string, instrucciones: string }} dependencias.identidad
 * @returns {McpServer}
 */
export function crearServidorMcp({ registro, ejecutarHerramienta, identidad }) {
  const servidor = new McpServer({
    name: identidad.nombre,
    version: identidad.version,
    instructions: identidad.instrucciones,
  });

  publicarHerramientas(servidor, registro, ejecutarHerramienta);
  return servidor;
}
