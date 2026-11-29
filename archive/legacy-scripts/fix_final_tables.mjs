import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
const delay = ms => new Promise(r => setTimeout(r, ms));
let cc = 0;
async function call(tool, args = {}, client) {
  cc++;
  const res = await client.callTool({ name: tool, arguments: args });
  const text = res.content?.[0]?.text || '';
  if (res.isError) throw new Error(text);
  try { return JSON.parse(text); } catch { return text; }
}

async function main() {
  console.log('Conectando...');
  const transport = new StdioClientTransport({ command: 'node', args: ['src/server.js'] });
  const client = new Client({ name: 'fix-tables', version: '1.0.0' });
  await client.connect(transport);

  const info = await call('document_info', {}, client);
  console.log('Documento:', info.name, '| Tablas:', info.tables);

  console.log('\nFormateando tablas APA 7...\n');

  for (let t = 1; t <= info.tables; t++) {
    try {
      const tableInfo = await call('table_get', { table: t }, client);
      await delay(200);
      
      // Remove all borders
      await call('table_format', { table: t, borderStyle: 'none' }, client);
      await delay(300);
      
      // Format header row
      for (let col = 1; col <= tableInfo.cols; col++) {
        await call('cell_format', { table: t, row: 1, col: col, alignment: 'center', bold: true, fontSize: 10 }, client);
        await delay(100);
      }
      
      // Format data rows
      for (let row = 2; row <= tableInfo.rows; row++) {
        for (let col = 1; col <= tableInfo.cols; col++) {
          const align = col === 1 ? 'left' : 'center';
          await call('cell_format', { table: t, row: row, col: col, alignment: align, fontSize: 10 }, client);
          await delay(50);
        }
      }
      
      console.log(`Tabla ${t}: OK (${tableInfo.rows}x${tableInfo.cols})`);
      await delay(300);
    } catch (e) {
      console.log(`Tabla ${t}: Error`);
      await delay(200);
    }
  }

  // Save
  console.log('\nGuardando...');
  await call('document_save', {}, client);
  await delay(500);

  console.log('\n=== TABLAS APA 7 APLICADAS ===');
  console.log('Total operaciones MCP:', cc);

  await client.close();
}

main().catch(e => { console.error('ERROR:', e.message); process.exit(1); });
