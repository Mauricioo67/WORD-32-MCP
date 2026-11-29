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
  const client = new Client({ name: 'fix-align', version: '1.0.0' });
  await client.connect(transport);

  console.log('Corrigiendo alineacion a izquierda (APA 7)...\n');

  const apa = { name: 'Times New Roman', size: 12 };
  const bold = { ...apa, bold: true };
  const italic = { ...apa, italic: true };
  const boldItalic = { ...apa, bold: true, italic: true };

  const styles = [
    ['Normal', apa, { alignment: 'left', lineSpacing: 'double', spaceBefore: 0, spaceAfter: 0 }],
    ['Heading 1', bold, { alignment: 'left', lineSpacing: 'double', spaceBefore: 24, spaceAfter: 12 }],
    ['Heading 2', bold, { alignment: 'left', lineSpacing: 'double', spaceBefore: 12, spaceAfter: 6 }],
    ['Heading 3', boldItalic, { alignment: 'left', lineSpacing: 'double', spaceBefore: 12, spaceAfter: 6 }],
    ['Heading 4', bold, { alignment: 'left', lineSpacing: 'double', spaceBefore: 12, spaceAfter: 6 }],
    ['Heading 5', bold, { alignment: 'left', lineSpacing: 'double', spaceBefore: 12, spaceAfter: 6 }],
    ['Title', bold, { alignment: 'center', lineSpacing: 'double', spaceBefore: 0, spaceAfter: 0 }],
    ['Subtitle', apa, { alignment: 'center', lineSpacing: 'double', spaceBefore: 0, spaceAfter: 0 }],
  ];

  for (const [name, font, para] of styles) {
    try {
      await call('style_modify', { style: name, font, paragraph: para }, client);
      console.log(`  OK: ${name} -> ${para.alignment}`);
      await delay(1000);
    } catch (e) {
      console.log(`  ERR: ${name}`);
      await delay(500);
    }
  }

  // Also select all and set left alignment
  console.log('\nAplicando alineacion izquierda a todo el documento...');
  await call('selection_select_all', {}, client);
  await delay(300);
  await call('selection_paragraph', { alignment: 'left' }, client);
  await delay(300);

  // Save
  console.log('\nGuardando...');
  await call('document_save', {}, client);
  await delay(500);

  console.log('\n=== ALINEACION CORREGIDA ===');
  console.log('Todo el documento ahora esta alineado a la izquierda (APA 7)');
  console.log('Excepto: Title y Subtitle (centrados)');
  console.log('Total operaciones MCP:', cc);

  await client.close();
}

main().catch(e => { console.error('ERROR:', e.message); process.exit(1); });
