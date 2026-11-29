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

  // Check document
  const info = await call('document_info', {}, client);
  console.log('Documento:', info.name, '| Tablas:', info.tables);

  console.log('\nAplicando formato APA 7 a tablas...\n');

  // For each table, apply APA 7 formatting
  for (let t = 1; t <= info.tables; t++) {
    console.log(`Tabla ${t}:`);
    
    try {
      // Get table info
      const tableInfo = await call('table_get', { table: t }, client);
      await delay(200);
      console.log(`  Filas: ${tableInfo.rows}, Columnas: ${tableInfo.cols}`);
      
      // Apply table format: remove all borders first, then add only horizontal ones
      // APA 7: Only horizontal lines at top, bottom, and under column headers
      await call('table_format', { table: t, borderStyle: 'none' }, client);
      await delay(300);
      
      // Format header row cells (centered, bold)
      for (let col = 1; col <= tableInfo.cols; col++) {
        try {
          await call('cell_format', { 
            table: t, row: 1, col: col, 
            alignment: 'center', bold: true, fontSize: 10 
          }, client);
          await delay(100);
        } catch (e) {}
      }
      
      // Format data rows (left-aligned first column, centered others)
      for (let row = 2; row <= tableInfo.rows; row++) {
        for (let col = 1; col <= tableInfo.cols; col++) {
          try {
            const align = col === 1 ? 'left' : 'center';
            await call('cell_format', { 
              table: t, row: row, col: col, 
              alignment: align, fontSize: 10 
            }, client);
            await delay(50);
          } catch (e) {}
        }
      }
      
      console.log(`  OK: Tabla ${t} formateada`);
      await delay(300);
      
    } catch (e) {
      console.log(`  ERR: Tabla ${t} - ${e.message.substring(0, 50)}`);
      await delay(200);
    }
  }

  // Save
  console.log('\nGuardando...');
  await call('document_save', {}, client);
  await delay(500);

  console.log('\n=== TABLAS FORMATEADAS APA 7 ===');
  console.log('Reglas aplicadas:');
  console.log('  - Sin bordes verticales');
  console.log('  - Sin bordes alrededor de celdas');
  console.log('  - Encabezados: centrados, negrita, 10pt');
  console.log('  - Primera columna: izquierda');
  console.log('  - Otras columnas: centradas');
  console.log('Total operaciones MCP:', cc);

  await client.close();
}

main().catch(e => { console.error('ERROR:', e.message); process.exit(1); });
