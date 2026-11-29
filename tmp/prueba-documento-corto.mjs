import { construirServidor } from '../src/infraestructura/composicion.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { setTimeout } from 'node:timers/promises';

const { servidor } = construirServidor();

const transporte = new StdioServerTransport();
await servidor.connect(transporte);

// Esperar a que el servidor esté listo
await setTimeout(2000, 0);

// Comandos para crear un documento corto
const comandos = [
  { id: 1, command: 'ping', args: {} },
  { id: 2, command: 'word_launch', args: {} },
  { id: 3, command: 'document_create', args: { name: 'PruebaCorta', path: undefined } },
  { id: 4, command: 'text_insert_paragraph', args: { text: 'Este es un párrafo de prueba.' } },
  { id: 5, command: 'document_save', args: {} },
  { id: 6, command: 'word_quit', args: {} },
];

let salida = [];

for (const cmd of comandos) {
  // Escribimos el comando en el proceso
  const mensaje = JSON.stringify(cmd) + '\n';
  process.stdout.write('Enviando: ' + mensaje);
  process.stdin.write(mensaje);
  
  // Esperamos la respuesta
  await setTimeout(3000, 0);
}

// Cerramos el servidor
servidor.close();
console.log('Prueba completada');
