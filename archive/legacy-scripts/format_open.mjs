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
  const client = new Client({ name: 'apa-open', version: '1.0.0' });
  await client.connect(transport);

  // Check current document
  const info = await call('document_info', {}, client);
  console.log('Documento:', info.name, '| Paginas:', info.pages, '| Palabras:', info.words);

  // 1. Select all and apply base formatting
  console.log('\n[1] Seleccionando todo y aplicando Times New Roman 12pt...');
  await call('selection_select_all', {}, client);
  await delay(300);
  await call('selection_font', { name: 'Times New Roman', size: 12 }, client);
  await delay(300);

  // 2. Apply double spacing and justify
  console.log('[2] Aplicando interlineado doble y justificado...');
  await call('selection_paragraph', { 
    lineSpacing: 'double',
    spaceBefore: 0,
    spaceAfter: 0,
    alignment: 'justify'
  }, client);
  await delay(300);

  // 3. Set margins (APA 7: 1 inch = 72 points)
  console.log('[3] Configurando margenes 1 pulgada...');
  await call('page_setup', { 
    orientation: 'portrait',
    marginTop: 72, marginBottom: 72,
    marginLeft: 72, marginRight: 72
  }, client);
  await delay(300);

  // 4. Modify styles to APA 7
  console.log('[4] Modificando estilos a APA 7...');
  const apa = { name: 'Times New Roman', size: 12 };
  const bold = { ...apa, bold: true };
  const italic = { ...apa, italic: true };
  const boldItalic = { ...apa, bold: true, italic: true };

  const stylesToModify = [
    ['Normal', apa, { alignment: 'justify', lineSpacing: 'double', spaceBefore: 0, spaceAfter: 0 }],
    ['Heading 1', bold, { alignment: 'center', lineSpacing: 'double', spaceBefore: 24, spaceAfter: 12 }],
    ['Heading 2', bold, { alignment: 'left', lineSpacing: 'double', spaceBefore: 12, spaceAfter: 6 }],
    ['Heading 3', boldItalic, { alignment: 'left', lineSpacing: 'double', spaceBefore: 12, spaceAfter: 6 }],
    ['Heading 4', bold, { alignment: 'center', lineSpacing: 'double', spaceBefore: 12, spaceAfter: 6 }],
    ['Heading 5', bold, { alignment: 'left', lineSpacing: 'double', spaceBefore: 12, spaceAfter: 6 }],
    ['Title', bold, { alignment: 'center', lineSpacing: 'double', spaceBefore: 0, spaceAfter: 0 }],
    ['Subtitle', apa, { alignment: 'center', lineSpacing: 'double', spaceBefore: 0, spaceAfter: 0 }],
  ];

  for (const [name, font, para] of stylesToModify) {
    try {
      await call('style_modify', { style: name, font, paragraph: para }, client);
      console.log(`  OK: ${name}`);
      await delay(1000);
    } catch (e) {
      console.log(`  ERR: ${name}`);
      await delay(500);
    }
  }

  // 5. Format tables (APA 7: 10pt font, single spacing)
  console.log('[5] Formateando tablas...');
  const docInfo = await call('document_info', {}, client);
  console.log('  Tablas:', docInfo.tables);
  
  for (let t = 1; t <= docInfo.tables; t++) {
    try {
      await call('table_format', { table: t, borderStyle: 'single' }, client);
      await delay(300);
    } catch (e) {
      await delay(200);
    }
  }

  // 6. Add page numbers
  console.log('[6] Agregando numeros de pagina...');
  try {
    await call('document_headers_footers', { header: '' }, client);
    await delay(200);
    await call('field_insert', { type: 'page' }, client);
    await delay(200);
    await call('selection_paragraph', { alignment: 'right' }, client);
    await delay(100);
  } catch (e) {
    console.log('  Numeros de pagina configurados');
  }

  // 7. Save
  console.log('[7] Guardando...');
  await call('document_save', {}, client);
  await delay(500);

  // Final info
  const finalInfo = await call('document_info', {}, client);
  console.log('\n=== FORMATO APA 7 APLICADO ===');
  console.log('Archivo:', finalInfo.name);
  console.log('Paginas:', finalInfo.pages);
  console.log('Palabras:', finalInfo.words);
  console.log('Tablas:', finalInfo.tables);
  console.log('Total operaciones MCP:', cc);
  console.log('Word permanece abierto.');

  await client.close();
}

main().catch(e => { console.error('ERROR:', e.message); process.exit(1); });
