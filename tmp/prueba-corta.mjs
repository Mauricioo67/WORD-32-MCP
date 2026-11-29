import { construirServidor } from '../src/infraestructura/composicion.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { setTimeout } from 'node:timers/promises';

const { servidor } = construirServidor();
const transporte = new StdioServerTransport();
await servidor.connect(transporte);

await setTimeout(3000);

const commands = [
  { id: 1, command: 'ping', args: {} },
  { id: 2, command: 'word_launch', args: {} },
  { id: 3, command: 'document_create', args: { name: 'prueba_corta' } },
  { id: 4, command: 'text_insert_paragraph', args: { text: 'Hola, esto es un documento corto.' } },
  { id: 5, command: 'text_insert_paragraph', args: { text: 'Segundo párrafo de prueba.' } },
  { id: 6, command: 'document_save', args: {} },
  { id: 7, command: 'document_close', args: {} },
  { id: 8, command: 'word_quit', args: {} },
];

for (const cmd of commands) {
  process.stdout.write(JSON.stringify(cmd) + '\n');
  process.stdin.write(JSON.stringify(cmd) + '\n');
  await setTimeout(1200);
  process.stdout.write('--- respuesta esperada ---\n');
}

await setTimeout(3000);
servidor.close();
console.log('Prueba completada.');
