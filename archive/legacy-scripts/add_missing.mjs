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

async function makeTable(c, headers, rows) {
  await call('table_insert', { rows: rows.length + 1, cols: headers.length }, c);
  await delay(300);
  for (let j = 0; j < headers.length; j++) {
    await call('table_set_cell', { row: 1, col: j + 1, text: headers[j] }, c);
    await call('cell_format', { row: 1, col: j + 1, backgroundColor: '#2E4057', bold: true, alignment: 'center' }, c);
    await delay(50);
  }
  for (let i = 0; i < rows.length; i++) {
    for (let j = 0; j < rows[i].length; j++) {
      await call('table_set_cell', { row: i + 2, col: j + 1, text: rows[i][j] }, c);
      const align = j === 0 ? 'left' : 'center';
      await call('cell_format', { row: i + 2, col: j + 1, alignment: align }, c);
      await delay(30);
    }
  }
  await call('selection_move', { direction: 'end', unit: 'line' }, c);
  await delay(100);
  await call('text_insert_paragraph', { text: '' }, c);
  await delay(100);
}

async function main() {
  console.log('Conectando...');
  const transport = new StdioClientTransport({ command: 'node', args: ['src/server.js'] });
  const client = new Client({ name: 'add-missing', version: '1.0.0' });
  await client.connect(transport);

  // Go to section 11.1
  console.log('Buscando seccion 11.1...');
  await call('find_next', { find: '11.1 Resultados de la encuesta' }, client);
  await delay(300);
  
  // Find and delete the old table
  await call('find_next', { find: 'Pregunta' }, client);
  await delay(200);
  
  // Select the old table content
  await call('selection_move', { direction: 'down', unit: 'line', count: 12 }, client);
  await delay(200);
  await call('selection_move', { direction: 'home', unit: 'line' }, client);
  await delay(200);
  await call('selection_delete', {}, client);
  await delay(300);
  
  // Insert new table with 5 columns
  console.log('Insertando tabla...');
  await makeTable(client, ['N.', 'Pregunta', 'Promedio', 'Frecuencia', 'Nivel'], [
    ['1', 'Funciones claramente definidas', '2.8', '3 (A veces) - 40%', 'Bajo'],
    ['2', 'Informacion clara y oportuna', '2.6', '2 (Casi nunca) - 40%', 'Bajo'],
    ['3', 'Motivacion para actividades', '3.4', '4 (Casi siempre) - 40%', 'Moderado'],
    ['4', 'Coordinacion y comunicacion', '2.8', '3 (A veces) - 40%', 'Bajo'],
    ['5', 'Valores compartidos', '3.6', '4 (Casi siempre) - 40%', 'Moderado']
  ]);
  
  await call('text_insert_paragraph', { text: '' }, client);
  await delay(100);
  
  // Second table for items 6-10
  await makeTable(client, ['N.', 'Pregunta', 'Promedio', 'Frecuencia', 'Nivel'], [
    ['6', 'Jefe escucha opiniones', '4.2', '5 (Siempre) - 40%', 'Alto'],
    ['7', 'Respeto entre integrantes', '4.4', '5 (Siempre) - 60%', 'Alto'],
    ['8', 'Apoyo mutuo en carga alta', '2.4', '2 (Casi nunca) - 40%', 'Bajo'],
    ['9', 'Comunicacion de problemas', '2.6', '2 (Casi nunca) - 40%', 'Bajo'],
    ['10', 'Reconocimiento motiva', '3.2', '3 (A veces) - 40%', 'Moderado']
  ]);
  
  await call('text_insert_paragraph', { text: 'Promedio general: 3.20 (Moderado)' }, client);
  await delay(200);
  
  // Save
  await call('document_save', {}, client);
  await delay(500);
  
  console.log('\n=== TABLA ACTUALIZADA ===');
  console.log('Frecuencia y Porcentaje agregados');
  console.log('Total operaciones MCP:', cc);
  
  await client.close();
}

main().catch(e => { console.error('ERROR:', e.message); process.exit(1); });
