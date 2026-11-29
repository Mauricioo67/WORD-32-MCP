import { PuentePowershell } from '../src/infraestructura/puente-powershell.js';

const DOC = 'C:\\Users\\HP\\Downloads\\desarrollo2\\Modelado_UML_y_Diseño_SanMagno.docx';
const puente = new PuentePowershell({ tiempoMaximo: 240000, registro: () => {} });
const cmd = (c, a = {}, o = {}) => puente.ejecutar(c, a, o);

async function main() {
  const docs = await cmd('document_list', {});
  console.log('docs iniciales', JSON.stringify(docs));
  const abiertos = docs || [];
  const soloVacio = abiertos.length === 1 && (abiertos[0].name || '').startsWith('Documento');
  if (soloVacio) {
    console.log('cerrando instancia vacia');
    await cmd('quit', { save: false });
  }

  await cmd('document_open', { path: DOC }, { tiempoMaximo: 300000 });
  console.log('info', JSON.stringify(await cmd('document_info')));

  const texto = await cmd('document_get_text', { maxLength: 3000 });
  console.log('inicio:', JSON.stringify(texto.text.slice(0, 2200)));

  const outline = await cmd('document_outline', {}, { tiempoMaximo: 180000 });
  console.log('outline count', outline.count);
  console.log(JSON.stringify(outline.outline, null, 2));
}

main().catch(async (e) => {
  console.error('ERROR', e?.message || e);
  try { await puente.cerrar(); } catch {}
  process.exit(1);
});
