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

  // Simulate document flow: headings + 2-col tables, then 3-col table
  console.log('Creating 2-column tables first...');
  await call('style_apply', { style: 'Heading 1' }, client);
  await delay(100);
  await call('text_insert_paragraph', { text: 'Test Heading' }, client);
  await delay(100);

  // 2-column table
  await call('table_insert', { rows: 3, cols: 2 }, client);
  await delay(300);
  await call('table_set_cell', { row: 1, col: 1, text: 'H1' }, client);
  await delay(100);
  await call('table_set_cell', { row: 1, col: 2, text: 'H2' }, client);
  await delay(100);
  await call('text_insert_paragraph', { text: '' }, client);
  await delay(200);

  // Another 2-column table
  await call('table_insert', { rows: 3, cols: 2 }, client);
  await delay(300);
  await call('table_set_cell', { row: 1, col: 1, text: 'A' }, client);
  await delay(100);
  await call('table_set_cell', { row: 1, col: 2, text: 'B' }, client);
  await delay(100);
  await call('text_insert_paragraph', { text: '' }, client);
  await delay(200);

  console.log('Now creating 3-column table...');
  await call('table_insert', { rows: 4, cols: 3 }, client);
  await delay(500);
  
  // Check what we got
  const info = await call('table_get', {}, client);
  console.log('Table info:', JSON.stringify(info));
  
  // Try setting cells
  try {
    await call('table_set_cell', { row: 1, col: 1, text: 'X1' }, client);
    await delay(100);
    await call('table_set_cell', { row: 1, col: 2, text: 'X2' }, client);
    await delay(100);
    await call('table_set_cell', { row: 1, col: 3, text: 'X3' }, client);
    console.log('SUCCESS: 3-column table works!');
  } catch (e) {
    console.log('FAILED:', e.message);
  }

  // List all tables
  const docInfo = await call('document_info', {}, client);
  console.log('Document info:', JSON.stringify(docInfo));

  await call('document_close', { save: false }, client);
  await call('word_quit', { save: false }, client);
  await client.close();
}
main().catch(e => { console.error(e.message); process.exit(1); });
