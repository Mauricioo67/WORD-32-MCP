import fs from 'node:fs';
import { PuentePowershell } from '../src/infraestructura/puente-powershell.js';

const DIR = 'C:\\Users\\HP\\Downloads\\desarrollo2\\asd';
const DOC = 'C:\\Users\\HP\\Downloads\\desarrollo2\\Modelado_UML_y_Diseño_SanMagno.docx';
const BAK = 'C:\\Users\\HP\\Downloads\\desarrollo2\\Modelado_UML_y_Diseño_SanMagno.bak.docx';
const PDF = 'C:\\Users\\HP\\AppData\\Local\\Temp\\opencode\\anexo_er.pdf';

const FIGURAS = [
  [17, 'Diagrama entidad-relación clásico del catálogo y los contactos', `${DIR}\\er17.png`],
  [18, 'Diagrama entidad-relación clásico de las compras y el inventario', `${DIR}\\er18.png`],
  [19, 'Diagrama entidad-relación clásico de las ventas, las recetas y los cobros', `${DIR}\\er19.png`],
  [20, 'Diagrama entidad-relación clásico de los turnos, la caja y los tratamientos', `${DIR}\\er20.png`],
];

const INTRO =
  'Este anexo presenta el diagrama entidad-relación clásico del caso Farmacia San Magno con la notación de Chen: ' +
  'los rectángulos representan entidades, los rombos relaciones, los óvalos atributos y las líneas cardinalidades. ' +
  'Las cuatro figuras cubren las diecisiete tablas del modelo y todas sus claves foráneas. ' +
  'Las entidades dibujadas en gris punteado ya fueron descritas en una figura anterior y se repiten únicamente como referencia para mostrar la relación. ' +
  'Las claves primarias se muestran subrayadas.';

fs.copyFileSync(BAK, DOC);
console.log('restaurado respaldo sobre el documento');

const puente = new PuentePowershell({ tiempoMaximo: 240000, registro: (m) => console.log('[ps]', m) });
const cmd = (c, a = {}, o = {}) => puente.ejecutar(c, a, o);
const alFinal = () => cmd('selection_move', { direction: 'end' });

async function figura(numero, titulo, png) {
  await alFinal();

  await cmd('selection_font', { reset: true, name: 'Times New Roman', size: 12, bold: true, italic: false, color: '#000000' });
  await cmd('selection_paragraph', { alignment: 'left', lineSpacing: 'single', firstLineIndent: 0, spaceBefore: 12, spaceAfter: 0, keepNext: true });
  await cmd('text_insert', { text: `Figura ${numero}` });
  await cmd('text_insert', { text: '', newLine: true });

  await cmd('selection_font', { reset: true, name: 'Times New Roman', size: 12, bold: false, italic: true, color: '#000000' });
  await cmd('selection_paragraph', { alignment: 'left', lineSpacing: 'single', firstLineIndent: 0, spaceBefore: 0, spaceAfter: 6, keepNext: true });
  await cmd('text_insert', { text: titulo, newLine: true });

  await cmd('selection_font', { reset: true, name: 'Times New Roman', size: 12, bold: false, italic: false, color: '#000000' });
  await cmd('selection_paragraph', { alignment: 'center', lineSpacing: 'single', firstLineIndent: 0, spaceBefore: 0, spaceAfter: 6 });
  await cmd('image_insert', { path: png, width: 460 }, { tiempoMaximo: 180000 });

  await alFinal();
  await cmd('text_insert', { text: '', newLine: true });
  await alFinal();
}

async function main() {
  await cmd('document_open', { path: DOC }, { tiempoMaximo: 300000 });
  console.log('abierto', JSON.stringify(await cmd('document_info')));

  await alFinal();
  await cmd('insert_page_break', {});

  await cmd('text_insert', { text: 'Anexo A. Diagrama entidad-relación clásico (notación Chen)' });
  await cmd('style_apply', { style: 'Título 1' });
  await cmd('selection_font', { reset: true, name: 'Times New Roman', size: 16, bold: true, color: '#000000' });
  await cmd('selection_paragraph', { alignment: 'left', lineSpacing: 'single', firstLineIndent: 0, spaceBefore: 0, spaceAfter: 12, keepNext: true });
  await cmd('text_insert', { text: '', newLine: true });

  await cmd('style_apply', { style: 'Normal' });
  await cmd('selection_font', { reset: true, name: 'Times New Roman', size: 12, bold: false, italic: false, color: '#000000' });
  await cmd('selection_paragraph', { alignment: 'justify', lineSpacing: 'double', firstLineIndent: 36, spaceBefore: 0, spaceAfter: 0 });
  await cmd('text_insert', { text: INTRO, newLine: true });

  for (let i = 0; i < FIGURAS.length; i++) {
    if (i > 0) {
      await alFinal();
      await cmd('insert_page_break', {});
    }
    await figura(...FIGURAS[i]);
  }

  console.log('info tras insertar', JSON.stringify(await cmd('document_info')));
  console.log('imagenes', JSON.stringify(await cmd('image_list')));
  console.log('guardado', JSON.stringify(await cmd('document_save', {})));

  try {
    console.log('pdf', JSON.stringify(await cmd('document_save', { path: PDF }, { tiempoMaximo: 240000 })));
  } catch (e) {
    console.log('pdf error', e.message);
  }
  await puente.cerrar();
}

main().catch(async (e) => {
  console.error('ERROR', e?.message || e);
  try { await puente.cerrar(); } catch {}
  process.exit(1);
});
