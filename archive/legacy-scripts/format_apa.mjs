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
  console.log('Conectando al servidor Word MCP...');
  const transport = new StdioClientTransport({ command: 'node', args: ['src/server.js'] });
  const client = new Client({ name: 'apa-format', version: '1.0.0' });
  await client.connect(transport);
  console.log('Conectado!\n');

  // Launch Word and open document
  console.log('Abriendo Word y documento...');
  await call('word_launch', { visible: true }, client);
  await delay(2000);
  await call('document_open', { path: 'C:\\Users\\HP\\Desktop\\Actividad_7_Maracuya_Coffee.docx' }, client);
  await delay(1000);

  const info = await call('document_info', {}, client);
  console.log('Documento:', info.name, '| Paginas:', info.pages, '| Palabras:', info.words);

  // Select all and apply base APA 7 formatting
  console.log('\nAplicando formato base APA 7...');
  await call('selection_select_all', {}, client);
  await delay(300);
  await call('selection_font', { name: 'Times New Roman', size: 12 }, client);
  await delay(200);
  await call('selection_paragraph', { 
    lineSpacing: 'double',
    spaceBefore: 0,
    spaceAfter: 0,
    alignment: 'justify'
  }, client);
  await delay(300);

  // Fix margins (APA 7: 1 inch = 72 points)
  console.log('Configurando margenes APA...');
  await call('page_setup', { 
    orientation: 'portrait',
    marginTop: 72, marginBottom: 72,
    marginLeft: 72, marginRight: 72
  }, client);
  await delay(200);

  // Add page numbers in header
  console.log('Agregando numeros de pagina...');
  await call('document_headers_footers', { header: '' }, client);
  await delay(200);
  
  // Move to beginning of header and insert page number
  await call('selection_move', { direction: 'home', unit: 'line' }, client);
  await delay(200);
  await call('selection_paragraph', { alignment: 'right' }, client);
  await delay(100);
  await call('field_insert', { type: 'page' }, client);
  await delay(200);

  // Format headings (APA 7 style)
  console.log('\nFormato de encabezados...');
  
  // Heading 1: Bold, centered, 12pt Times New Roman
  await call('style_apply', { style: 'Heading 1' }, client);
  await delay(100);
  await call('style_modify', { 
    style: 'Heading 1',
    font: { name: 'Times New Roman', size: 12, bold: true },
    paragraph: { alignment: 'center', spaceBefore: 24, spaceAfter: 12 }
  }, client);
  await delay(200);

  // Heading 2: Bold, left-aligned, 12pt
  await call('style_apply', { style: 'Heading 2' }, client);
  await delay(100);
  await call('style_modify', { 
    style: 'Heading 2',
    font: { name: 'Times New Roman', size: 12, bold: true },
    paragraph: { alignment: 'left', spaceBefore: 12, spaceAfter: 6 }
  }, client);
  await delay(200);

  // Heading 3: Bold, left-aligned, 12pt (APA 7 level 3)
  await call('style_apply', { style: 'Heading 3' }, client);
  await delay(100);
  await call('style_modify', { 
    style: 'Heading 3',
    font: { name: 'Times New Roman', size: 12, bold: true, italic: true },
    paragraph: { alignment: 'left', spaceBefore: 12, spaceAfter: 6 }
  }, client);
  await delay(200);

  // Format tables (APA 7 style)
  console.log('\nFormato de tablas...');
  const docInfo = await call('document_info', {}, client);
  console.log('Tablas encontradas:', docInfo.tables);

  for (let t = 1; t <= docInfo.tables; t++) {
    try {
      await call('table_format', { table: t, borderStyle: 'single' }, client);
      await delay(100);
      // Set font in table cells
      await call('cell_format', { table: t, row: 1, col: 1, fontSize: 10 }, client);
      await delay(50);
    } catch (e) {
      // Continue
    }
  }

  // Save formatted document
  console.log('\nGuardando documento formateado...');
  await call('document_save', { path: 'C:\\Users\\HP\\Desktop\\Actividad_7_Maracuya_Coffee_APA.docx' }, client);
  await delay(500);

  // Final info
  const finalInfo = await call('document_info', {}, client);
  console.log('\n=== FORMATO APA 7 APLICADO ===');
  console.log('Archivo: C:\\Users\\HP\\Desktop\\Actividad_7_Maracuya_Coffee_APA.docx');
  console.log('Paginas:', finalInfo.pages);
  console.log('Palabras:', finalInfo.words);
  console.log('Tablas:', finalInfo.tables);
  console.log('Total operaciones MCP:', cc);
  console.log('Word permanece abierto para revision.');

  await client.close();
}

main().catch(e => { console.error('ERROR:', e.message); process.exit(1); });
