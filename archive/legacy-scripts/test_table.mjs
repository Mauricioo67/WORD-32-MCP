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
  
  console.log('Test 1: 3 columns no style...');
  await call('table_insert', { rows: 3, cols: 3 }, client);
  await delay(500);
  const info1 = await call('table_get', {}, client);
  console.log('Result:', JSON.stringify(info1));
  
  console.log('\nTest 2: 3 columns with Table Grid...');
  await call('text_insert_paragraph', { text: '' }, client);
  await delay(200);
  await call('table_insert', { rows: 3, cols: 3, style: 'Table Grid' }, client);
  await delay(500);
  const info2 = await call('table_get', {}, client);
  console.log('Result:', JSON.stringify(info2));
  
  console.log('\nTest 3: 6 columns no style...');
  await call('text_insert_paragraph', { text: '' }, client);
  await delay(200);
  await call('table_insert', { rows: 3, cols: 6 }, client);
  await delay(500);
  const info3 = await call('table_get', {}, client);
  console.log('Result:', JSON.stringify(info3));

  await call('document_close', { save: false }, client);
  await call('word_quit', { save: false }, client);
  await client.close();
}
main().catch(e => { console.error(e.message); process.exit(1); });
