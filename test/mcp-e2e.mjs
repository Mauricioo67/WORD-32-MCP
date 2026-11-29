// Prueba del servidor MCP por stdio: handshake, listado y un par de llamadas.
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SERVER = path.join(__dirname, '..', 'src', 'servidor.js');

const transport = new StdioClientTransport({ command: process.execPath, args: [SERVER] });
const client = new Client({ name: 'probe', version: '1.0.0' });

const t0 = Date.now();
await client.connect(transport);
console.log('handshake OK en', Date.now() - t0, 'ms');

const tools = await client.listTools();
console.log('herramientas:', tools.tools.length);

const call = async (name, args = {}) => {
  const r = await client.callTool({ name, arguments: args });
  const text = r.content?.[0]?.text ?? '';
  console.log(`${name} -> isError=${!!r.isError} :: ${text.slice(0, 160)}`);
  return r;
};

try {
  await call('word_health');
  await call('diagnose');
  await call('word_launch', { visible: false });
  await call('document_create');
  await call('text_insert_paragraph', { text: 'Hola desde el cliente MCP' });
  await call('style_list');
  await call('document_close', { save: false });
  await call('word_quit');
} catch (e) {
  console.error('FALLO:', e.message);
  // Sin esto el proceso terminaria con 0 y la falla pasaria inadvertida.
  process.exitCode = 1;
} finally {
  await client.close();
}
