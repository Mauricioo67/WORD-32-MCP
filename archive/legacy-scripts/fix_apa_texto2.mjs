/*
 * Segundo pase de correcciones: las que fallaron en el primer intento
 * (mayúscula inicial / reemplazos dentro de celdas de tabla).
 * Uso: node fix_apa_texto2.mjs
 */
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const delay = (ms) => new Promise((r) => setTimeout(r, ms));
let cc = 0;

function call(client, tool, args = {}) {
  cc++;
  return client.callTool({ name: tool, arguments: args }).then((res) => {
    const text = res.content?.[0]?.text || '';
    if (res.isError) throw new Error(`${tool}: ${text}`);
    try { return JSON.parse(text); } catch { return text; }
  });
}

let client;
const log = [];

async function fr(find, replace, label) {
  try {
    const r = await call(client, 'text_find_replace', { find, replace, matchCase: true });
    log.push(`${r?.replaced ? 'OK ' : '-- '} ${label}`);
  } catch (e) {
    log.push(`ERR ${label}: ${e.message}`);
  }
  await delay(120);
}

async function main() {
  console.log('Conectando al servidor Word MCP...');
  const transport = new StdioClientTransport({ command: 'node', args: ['src/server.js'] });
  client = new Client({ name: 'apa-fix-texto2', version: '1.0.0' });
  await client.connect(transport);
  console.log('Conectado.\n');

  await call(client, 'word_launch', { visible: true });
  await delay(2500);

  const OUT = 'C:\\Users\\HP\\Downloads\\mcp\\Comparacion_MariaDB_PostgreSQL_APA7.docx';
  const docs = await call(client, 'document_list', {});
  if (!JSON.stringify(docs).includes('Comparacion_MariaDB_PostgreSQL_APA7')) {
    await call(client, 'document_open', { path: OUT });
    await delay(1500);
  }

  console.log('Segundo pase de correcciones...\n');

  // E6a: "Rediseño" dentro de una celda -> reemplazo por celda
  await fr('Rediseño', 'Reescritura', 'E6a Rediseño -> Reescritura (celda)');

  // E6b: "Mejora" (celda de Tabla 5, fila DDL)
  await fr('Mejora', 'Directo', 'E6b Mejora -> Directo (celda)');

  // E6c: "Ganancia" (celda de Tabla 5)
  await fr('Ganancia', 'Ajustes', 'E6c Ganancia -> Ajustes (celda)');

  // E7: mayúscula inicial en el párrafo del resumen cuantitativo
  await fr('Aproximadamente el ochenta por ciento del esfuerzo real', 'La mayor parte del esfuerzo restante', 'E7 mayúscula');

  // E8d: errata "concommunity"
  await fr('concommunity', 'con comunidad', 'E8d errata concommunity');

  // E8k: frase introductoria de veredictos
  await fr('Los veredictos son: directo, ajustes menores, reescritura/rediseño, o sin equivalente en el destino.',
    'Los veredictos son: directo, ajustes menores, reescritura/rediseño, o sin equivalente en el destino (los mismos que se usan en las tablas).',
    'E8k veredictos (nota)');

  // E8m: "se reescriben como" -> "se reescribe como" (ya no aplica: primero cambió UPDATE FROM)
  await fr('se reescriben como UPDATE', 'se reescribe como UPDATE', 'E8m número verbal');

  // Guardar
  console.log('Guardando...');
  await call(client, 'document_save', {});
  await delay(600);

  console.log('\n=== RESULTADO DEL SEGUNDO PASE ===');
  for (const l of log) console.log(l);
  console.log('\nOperaciones MCP:', cc);

  await client.close();
}

main().catch(async (e) => {
  console.error('ERROR:', e.message);
  try { await client?.close(); } catch { }
  process.exit(1);
});
