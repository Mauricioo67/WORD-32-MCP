import { PuentePowershell } from '../src/infraestructura/puente-powershell.js';

const DOC = 'C:\\Users\\HP\\Downloads\\desarrollo2\\Modelado_UML_y_Diseño_SanMagno.docx';
const puente = new PuentePowershell({ tiempoMaximo: 240000, registro: () => {} });
const cmd = (c, a = {}, o = {}) => puente.ejecutar(c, a, o);

async function main() {
  const launch = await cmd('launch', { visible: true }, { tiempoMaximo: 120000 });
  console.log('launch', JSON.stringify(launch));
  console.log('docs', JSON.stringify(await cmd('document_list', {})));

  await cmd('document_activate', { path: DOC });
  console.log('info', JSON.stringify(await cmd('document_info')));

  const texto = await cmd('document_get_text', { maxLength: 4000 });
  console.log('inicio:', JSON.stringify(texto.text.slice(0, 2500)));

  const outline = await cmd('document_outline', {}, { tiempoMaximo: 180000 });
  console.log('outline count', outline.count);
  console.log(JSON.stringify(outline.outline, null, 2));

  const t = (await cmd('document_get_text', {})).text;
  for (const clave of ['Índice', 'Indice', 'INDICE', 'Contenido', 'CONTENIDO', 'Tabla de contenido']) {
    const i = t.indexOf(clave);
    if (i >= 0) console.log('encontrado', JSON.stringify(clave), 'en', i, 'contexto:', JSON.stringify(t.slice(Math.max(0, i - 80), i + 200)));
  }
}

main().catch((e) => { console.error('ERROR', e?.message || e); process.exit(1); });
