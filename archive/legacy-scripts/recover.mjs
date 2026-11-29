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
  const client = new Client({ name: 'recover', version: '1.0.0' });
  await client.connect(transport);

  // Try undo multiple times
  console.log('Intentando recuperar contenido con Undo...');
  for (let i = 0; i < 20; i++) {
    try {
      await call('undo', {}, client);
      await delay(500);
      const info = await call('document_info', {}, client);
      console.log(`Undo ${i+1}: Palabras=${info.words}, Paginas=${info.pages}, Tablas=${info.tables}`);
      if (info.words > 100) {
        console.log('¡Contenido recuperado!');
        break;
      }
    } catch (e) {
      console.log(`Undo ${i+1}: Error - ${e.message.substring(0, 40)}`);
    }
  }

  // Check final state
  const info = await call('document_info', {}, client);
  console.log('\nEstado final:', JSON.stringify(info, null, 2));

  await client.close();
}

main().catch(e => { console.error('ERROR:', e.message); process.exit(1); });
