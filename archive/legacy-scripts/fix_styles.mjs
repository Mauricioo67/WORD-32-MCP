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
  const client = new Client({ name: 'fix-styles', version: '1.0.0' });
  await client.connect(transport);

  await call('word_launch', { visible: true }, client);
  await delay(2000);

  // Check if document is open
  const docs = await call('document_list', {}, client);
  console.log('Documentos abiertos:', docs.length || docs);
  
  if (!docs || (Array.isArray(docs) && docs.length === 0)) {
    console.log('Abriendo documento...');
    await call('document_open', { path: 'C:\\Users\\HP\\Desktop\\Actividad_7_Maracuya_Coffee_APA.docx' }, client);
    await delay(1500);
  }

  // List available styles
  console.log('\nEstilos disponibles:');
  const styles = await call('style_list', {}, client);
  if (styles && styles.styles) {
    const names = styles.styles.map(s => s.name || s.NameLocal);
    console.log('Total:', names.length);
    // Show first 20
    names.slice(0, 30).forEach(n => console.log(' -', n));
    if (names.length > 30) console.log(' ... y', names.length - 30, 'mas');
  }

  // Modify core APA 7 styles
  console.log('\nModificando estilos APA 7...');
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
      console.log(`  ERR: ${name} - ${e.message.substring(0, 60)}`);
      await delay(500);
    }
  }

  // Save
  console.log('\nGuardando...');
  try {
    await call('document_save', { path: 'C:\\Users\\HP\\Desktop\\Actividad_7_Maracuya_Coffee_APA.docx' }, client);
    console.log('Guardado correctamente.');
  } catch (e) {
    console.log('Error al guardar:', e.message.substring(0, 80));
  }

  console.log('\nTotal operaciones MCP:', cc);
  await client.close();
}

main().catch(e => { console.error('ERROR:', e.message); process.exit(1); });
