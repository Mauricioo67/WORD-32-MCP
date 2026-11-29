import { PuentePowershell } from '../src/infraestructura/puente-powershell.js';

const DOC = 'C:\\Users\\HP\\Downloads\\desarrollo2\\Modelado_UML_y_Diseño_SanMagno.docx';

const puente = new PuentePowershell({ tiempoMaximo: 180000, registro: (m) => console.log('[ps]', m) });
const cmd = (c, a = {}, o = {}) => puente.ejecutar(c, a, o);

async function main() {
  await cmd('document_open', { path: DOC }, { tiempoMaximo: 300000 });
  console.log('info', JSON.stringify(await cmd('document_info')));

  const texto = await cmd('document_get_text', {});
  const t = texto.text;
  const idx = t.indexOf('Anexo A');
  console.log('anexo en caracter', idx, 'de', t.length);
  console.log('cola:', JSON.stringify(t.slice(idx, idx + 1400)));

  for (const objetivo of ['Anexo A', 'Figura 17', 'Figura 18', 'Figura 19', 'Figura 20']) {
    const r = await cmd('find_next', { text: objetivo });
    console.log('buscar', objetivo, JSON.stringify(r));
  }

  await cmd('document_close', { save: false });
  await cmd('quit', { save: false });
  await puente.cerrar();
}

main().catch(async (e) => {
  console.error('ERROR', e?.message || e);
  try { await puente.cerrar(); } catch {}
  process.exit(1);
});
