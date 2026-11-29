import { PuentePowershell } from '../src/infraestructura/puente-powershell.js';

const DOC = 'C:\\Users\\HP\\Downloads\\desarrollo2\\Modelado_UML_y_Diseño_SanMagno.docx';
const puente = new PuentePowershell({ tiempoMaximo: 180000, registro: () => {} });
const cmd = (c, a = {}, o = {}) => puente.ejecutar(c, a, o);

async function main() {
  await cmd('document_open', { path: DOC }, { tiempoMaximo: 300000 });
  await cmd('selection_move', { direction: 'home' });
  for (const objetivo of ['Anexo A', 'Figura 17', 'Figura 18', 'Figura 19', 'Figura 20']) {
    const r = await cmd('find_next', { find: objetivo });
    const info = await cmd('selection_get_info', {});
    console.log(objetivo, '->', r.found ? `encontrado en pagina ${info.page}` : 'NO encontrado');
  }
  console.log('info', JSON.stringify(await cmd('document_info')));
  await cmd('document_close', { save: false });
  await cmd('quit', { save: false });
  await puente.cerrar();
}

main().catch(async (e) => {
  console.error('ERROR', e?.message || e);
  try { await puente.cerrar(); } catch {}
  process.exit(1);
});
