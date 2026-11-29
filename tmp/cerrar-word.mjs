import { PuentePowershell } from '../src/infraestructura/puente-powershell.js';

const DOC = 'C:\\Users\\HP\\Downloads\\desarrollo2\\Modelado_UML_y_Diseño_SanMagno.docx';

const puente = new PuentePowershell({ tiempoMaximo: 120000, registro: (m) => console.log('[ps]', m) });
const cmd = (c, a = {}, o = {}) => puente.ejecutar(c, a, o);

async function main() {
  await cmd('launch', { visible: true }, { tiempoMaximo: 120000 });
  const docs = await cmd('document_list', {});
  console.log('documentos', JSON.stringify(docs));

  const abierto = (docs?.documents || docs || []).some((d) => {
    const p = typeof d === 'string' ? d : d.path || d.fullName || d.name;
    return p && p.toLowerCase().includes('modelado_uml');
  });
  if (!abierto) {
    console.log('no hay documento objetivo abierto');
    await cmd('quit', { save: false });
    await puente.cerrar();
    return;
  }

  await cmd('document_activate', { path: DOC });
  console.log('cerrado', JSON.stringify(await cmd('document_close', { save: false })));
  await cmd('quit', { save: false });
  await puente.cerrar();
}

main().catch(async (e) => {
  console.error('ERROR', e?.message || e);
  try { await puente.cerrar(); } catch {}
  process.exit(1);
});
