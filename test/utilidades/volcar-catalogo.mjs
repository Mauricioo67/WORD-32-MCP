// Vuelca el catalogo de herramientas MCP a JSON para comparar antes/despues de un refactor.
// Uso: node test/utilidades/volcar-catalogo.mjs <destino.json>
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SERVIDOR = process.argv[3] || path.join(__dirname, '..', '..', 'src', 'servidor.js');
const destino = process.argv[2] || path.join(__dirname, '..', '..', 'tmp', 'catalogo.json');

const transporte = new StdioClientTransport({ command: process.execPath, args: [SERVIDOR] });
const cliente = new Client({ name: 'volcado', version: '1.0.0' });
await cliente.connect(transporte);

const { tools } = await cliente.listTools();
const catalogo = tools
  .map((t) => ({ nombre: t.name, descripcion: t.description, esquema: t.inputSchema }))
  .sort((a, b) => a.nombre.localeCompare(b.nombre));

mkdirSync(path.dirname(destino), { recursive: true });
writeFileSync(destino, JSON.stringify(catalogo, null, 2));
console.log(`herramientas: ${catalogo.length} -> ${destino}`);

await cliente.close();
