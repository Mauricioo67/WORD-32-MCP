import { construirServidor } from '../src/infraestructura/composicion.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { setTimeout } from 'node:timers/promises';

const { servidor, puerto } = construirServidor();
const transporte = new StdioServerTransport();
await servidor.connect(transporte);

// dar tiempo al servidor para inicializar
await setTimeout(3000);

const enviar = (cmd) => {
  const msg = JSON.stringify(cmd) + '\n';
  process.stdout.write(`[ENVIO] ${msg}`);
  process.stdin.write(msg);
  return new Promise((resolve) => {
    // aqui no tenemos forma de saber cuando llega la respuesta, asi que timeout
    setTimeout(resolve, 8000);
  });
};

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
  await enviar(cmd);
  await setTimeout(1200);
}

// Esperar un poco más para ver si hay salida acumulada
await setTimeout(4000);

servidor.close();
console.log('Fin de la prueba.');
