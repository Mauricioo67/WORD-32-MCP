import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
const delay = ms => new Promise(r => setTimeout(r, ms));
async function call(tool, args = {}, client) {
  const res = await client.callTool({ name: tool, arguments: args });
  const text = res.content?.[0]?.text || '';
  if (res.isError) throw new Error(text);
  try { return JSON.parse(text); } catch { return text; }
}
async function main() {
  const transport = new StdioClientTransport({ command: 'node', args: ['src/server.js'] });
  const client = new Client({ name: 'test', version: '1.0.0' });
  await client.connect(transport);
  await call('word_launch', { visible: true }, client);
  await delay(2000);
  await call('document_create', {}, client);
  await delay(500);

  console.log('Creating 2-col table...');
  await call('table_insert', { rows: 3, cols: 2 }, client);
  await delay(300);
  await call('table_set_cell', { row: 1, col: 1, text: 'H1' }, client);
  await delay(100);
  
  // Move cursor AFTER the table using End key then right
  console.log('Moving cursor after table...');
  await call('selection_move', { direction: 'end', unit: 'line' }, client);
  await delay(200);
  await call('text_insert_paragraph', { text: '' }, client);
  await delay(200);
  
  // Create 3-column table
  console.log('Creating 3-col table...');
  await call('table_insert', { rows: 4, cols: 3 }, client);
  await delay(500);
  
  const info = await call('table_get', {}, client);
  console.log('Table info:', JSON.stringify(info));
  
  try {
    await call('table_set_cell', { row: 1, col: 1, text: 'X1' }, client);
    await delay(100);
    await call('table_set_cell', { row: 1, col: 2, text: 'X2' }, client);
    await delay(100);
    await call('table_set_cell', { row: 1, col: 3, text: 'X3' }, client);
    console.log('SUCCESS!');
  } catch (e) {
    console.log('FAILED:', e.message);
  }

  await call('document_close', { save: false }, client);
  await call('word_quit', { save: false }, client);
  await client.close();
}
main().catch(e => { console.error(e.message); process.exit(1); });
