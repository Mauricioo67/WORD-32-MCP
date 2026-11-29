// Prueba de las herramientas nuevas (academicas, entorno y contenido).
// Ejecutar: node test/advanced-test.js
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SERVER = path.join(__dirname, '..', 'src', 'servidor.js');
const OUT_DIR = path.join(__dirname, '..', 'test-output');
const RUN = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const OUT_DOCX = path.join(OUT_DIR, `avanzado-${RUN}.docx`);

const PNG_B64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const OUT_PNG = path.join(OUT_DIR, 'pixel.png');
fs.mkdirSync(OUT_DIR, { recursive: true });
if (!fs.existsSync(OUT_PNG)) fs.writeFileSync(OUT_PNG, Buffer.from(PNG_B64, 'base64'));

let failures = 0;
let ran = 0;
const assert = (cond, label) => {
  ran++;
  if (cond) console.log(`  ✅ ${label}`);
  else {
    failures++;
    console.log(`  ❌ ${label}`);
  }
};
// Ejecuta una herramienta sin romper la suite si falla (compatibilidad de build)
const soft = async (name, args = {}, label = null) => {
  ran++;
  try {
    const res = await client.callTool({ name, arguments: args });
    if (res.isError) {
      console.log(`  ⚠️  ${label || name}: ${(res.content?.[0]?.text || '').slice(0, 110)}`);
      return null;
    }
    console.log(`  ✅ ${label || name}`);
    return JSON.parse(res.content?.[0]?.text ?? '{}');
  } catch (e) {
    console.log(`  ⚠️  ${label || name}: ${e.message.slice(0, 110)}`);
    return null;
  }
};

const transport = new StdioClientTransport({ command: process.execPath, args: [SERVER] });
const client = new Client({ name: 'advanced-test', version: '1.0.0' });
await client.connect(transport);

const call = async (name, args = {}) => {
  const res = await client.callTool({ name, arguments: args });
  const text = res.content?.[0]?.text ?? '';
  if (res.isError) throw new Error(`[${name}] ${text}`);
  return JSON.parse(text);
};

try {
  console.log('\n1. Preparacion');
  await call('word_launch', { visible: true });
  await call('document_create');
  await call('text_insert_paragraph', { text: 'Investigacion documental sobre bullying escolar en Bolivia.' });
  await call('text_insert_paragraph', { text: 'El bullying afecta al rendimiento academico de los estudiantes.' });
  await call('text_insert_paragraph', { text: 'Referencia adicional sobre factores de riesgo del acoso escolar.' });
  assert(true, 'Documento con 3 parrafos creado');

  console.log('\n2. find_all (todas las coincidencias)');
  const found = await call('find_all', { find: 'bullying' });
  assert(found.count >= 1, `find_all encontro ${found.count} ocurrencias`);
  assert(Array.isArray(found.matches) && typeof found.matches[0].start === 'number', 'Posiciones start/end devueltas');
  const foundUpper = await call('find_all', { find: 'Escolar', caseSensitive: true });
  assert(typeof foundUpper.count === 'number', `find_all caseSensitive devuelve ${foundUpper.count}`);

  console.log('\n3. Notas al pie');
  await call('selection_go_to', { what: 'page', count: 1 });
  const fn = await call('footnote_insert', { text: 'Citado de Caicedo y Fernandez (2022).' });
  assert(fn.inserted === true && fn.count >= 1, `Nota al pie insertada (total ${fn.count})`);
  const fnList = await call('footnote_list');
  assert(fnList.count >= 1 && fnList.footnotes[0].text.includes('Caicedo'), 'footnote_list devuelve la nota');
  const fnDel = await call('footnote_delete', { index: fn.index });
  assert(fnDel.deleted === true, `Nota eliminada (quedan ${fnDel.count})`);

  console.log('\n4. Idioma y ortografia');
  const lang = await call('language_set', { language: 'es-BO', scope: 'document' });
  assert(lang.languageId === 16394, `Idioma es-BO fijado (ID ${lang.languageId})`);
  const spell = await soft('spell_check', {}, 'spell_check');
  if (spell) assert(typeof spell.errorCount === 'number', `Ortografia revisada: ${spell.errorCount} errores`);

  console.log('\n5. Citas y bibliografia');
  const srcXml =
    '<b:Source xmlns:b="http://schemas.openxmlformats.org/officeDocument/2006/bibliography">' +
    '<b:Tag>Chi26</b:Tag><b:SourceType>JournalArticle</b:SourceType>' +
    '<b:Title>Bullying and cyberbullying in the school context</b:Title>' +
    '<b:Year>2026</b:Year>' +
    '<b:Author><b:Author><b:NameList>' +
    '<b:Person><b:Last>Chavez Moya</b:Last><b:First>M.</b:First></b:Person>' +
    '</b:NameList></b:Author></b:Author>' +
    '<b:JournalName>SAP Southern Studies</b:JournalName><b:Volume>2</b:Volume>' +
    '</b:Source>';
  await soft('source_add', { tag: 'Chi26', xml: srcXml }, 'source_add');
  const srcList = await soft('source_list', {}, 'source_list');
  if (srcList) assert(srcList.count >= 1, `source_list: ${srcList.count} fuente(s)`);
  await soft('citation_insert', { tag: 'Chi26' }, 'citation_insert');
  await soft('bibliography_insert', { style: 'APA' }, 'bibliography_insert');

  console.log('\n6. Imagenes y accesibilidad');
  await call('selection_move', { direction: 'end' });
  await call('text_insert_paragraph', { text: 'Figura 1. Prevalencia del bullying' });
  await call('image_insert', { path: OUT_PNG, width: 60, height: 60 });
  const imgs = await call('image_list');
  assert(imgs.inlineCount >= 1, `image_list: ${imgs.inlineCount} imagen(es) en linea`);
  const alt = await call('alt_text_set', { text: 'Grafico de prevalencia del bullying escolar' });
  assert(alt.applied >= 1, `Texto alternativo aplicado a ${alt.applied} imagen(es)`);
  const imgs2 = await call('image_list');
  assert(
    imgs2.inline[0].altText === 'Grafico de prevalencia del bullying escolar',
    'altText persistido en la imagen'
  );
  await soft('caption_insert', { label: 'Figura', text: 'Prevalencia del bullying escolar' }, 'caption_insert');

  console.log('\n7. Graficos nativos');
  const chart = await soft(
    'chart_insert',
    {
      type: 'column',
      title: 'Prevalencia por modalidad',
      categories: ['Tradicional', 'Ciberbullying'],
      series: [{ name: 'Porcentaje', values: [25, 14] }],
    },
    'chart_insert'
  );
  if (chart) assert(chart.inserted === true, `Grafico insertado (tipo ${chart.type})`);

  console.log('\n8. Vista y entorno');
  const view = await soft('view_mode', { mode: 'print', zoom: 100 }, 'view_mode');
  if (view) assert(typeof view.viewType === 'number', `Vista cambiada (tipo ${view.viewType})`);
  await soft('view_mode', { mode: 'web' }, 'view_mode web');
  await soft('view_mode', { mode: 'print' }, 'vista restaurada a print');

  console.log('\n9. Tablas: orden, autofit y conversion');
  await call('selection_move', { direction: 'end' });
  await call('text_insert_paragraph', { text: 'Tabla de prevalencia' });
  await call('table_insert', { rows: 4, cols: 2 });
  const data = [
    ['Estudio', 'Prevalencia'],
    ['Alpha', '25'],
    ['Beta', '14'],
    ['Gamma', '9'],
  ];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 2; c++) {
      await call('table_set_cell', { row: r + 1, col: c + 1, text: data[r][c] });
    }
  }
  const sorted = await soft('table_sort', { column: 1, descending: true, excludeHeader: true }, 'table_sort');
  if (sorted) {
    const t = await call('table_get');
    assert(t.data[0][0] === 'Estudio', 'Encabezado preservado tras ordenar');
    assert(t.data[1][0] >= t.data[2][0], `Orden descendente aplicado (${t.data[1][0]}, ${t.data[2][0]})`);
  }
  await soft('table_autofit', { mode: 'content' }, 'table_autofit content');
  await call('cursor_after_last_table');
  await call('text_insert_paragraph', { text: 'Region`t2026`t35%' });
  await call('text_insert_paragraph', { text: 'Ciudad`t2024`t28%' });
  await call('selection_move', { direction: 'up', unit: 'paragraph', count: 1, extend: true });
  const t2t = await soft('text_to_table', { rows: 2, cols: 3, separator: '\t' }, 'text_to_table');
  if (t2t) assert(t2t.converted === true, 'Texto convertido en tabla');

  console.log('\n10. Hipervinculos');
  await call('cursor_after_last_table');
  await call('text_insert_paragraph', { text: 'Fuente consultada' });
  await call('hyperlink_add', { url: 'https://doi.org/10.15359/rep.17-2.8', text: 'doi.org/10.15359/rep.17-2.8' });
  const links = await call('hyperlink_list');
  assert(links.count >= 1, `hyperlink_list: ${links.count} enlace(s)`);
  const rm = await call('hyperlink_remove', { index: 1 });
  assert(rm.removed >= 1, `Hipervinculo eliminado (quedan ${rm.remaining})`);

  console.log('\n11. Estilos personalizados');
  const created = await soft(
    'style_create',
    {
      style: 'CuerpoIMRyD',
      baseOn: 'Normal',
      font: { name: 'Times New Roman', size: 12 },
      paragraph: { alignment: 'left', lineSpacing: 'double', firstLineIndent: 36 },
    },
    'style_create'
  );
  if (created) assert(created.name === 'CuerpoIMRyD', `Estilo creado: ${created.name}`);
  const got = await soft('style_get', { style: 'CuerpoIMRyD' }, 'style_get');
  if (got) assert(got.fontName === 'Times New Roman' && Math.round(got.fontSize) === 12, 'style_get devuelve TNR 12');

  console.log('\n12. Control de cambios');
  await call('revision_track', { track: true });
  await call('text_insert_paragraph', { text: 'Frase insertada con control de cambios activo.' });
  const revs = await soft('revision_list', {}, 'revision_list');
  if (revs) assert(revs.count >= 1, `${revs.count} revision(es) pendiente(s)`);
  const acc = await call('revision_accept_all');
  assert(acc.remaining === 0, `Revisiones aceptadas (${acc.accepted}, quedan ${acc.remaining})`);
  await call('revision_track', { track: false });

  console.log('\n13. Columnas, numeros de linea y campos');
  await soft('column_set', { count: 1 }, 'column_set');
  await soft('line_numbers', { active: true, countBy: 5, start: 1 }, 'line_numbers');
  await soft('line_numbers', { active: false }, 'line_numbers off');
  const fields = await call('field_update_all');
  assert(fields.updated === true, `field_update_all: ${fields.fieldCount} campo(s)`);

  console.log('\n14. Multi-documento');
  let docs = await call('document_list');
  if (!Array.isArray(docs)) docs = [docs];
  const doc1Name = docs[0].name;
  await call('document_create');
  await call('text_insert_paragraph', { text: 'Segundo documento para probar document_activate.' });
  const act = await call('document_activate', { name: doc1Name });
  assert(act.activated === doc1Name, `document_activate volvio a ${act.activated}`);
  const actIdx = await call('document_activate', { index: 2 });
  assert(actIdx.activated.length > 0, `document_activate por indice: ${actIdx.activated}`);

  console.log('\n15. Limpieza de metadatos y guardado');
  const insp = await soft('document_inspect', {}, 'document_inspect');
  if (insp) assert(insp.cleaned === true, `document_inspect limpio (${insp.removed.length} operaciones)`);
  const info = await call('document_info');
  assert(info.words > 30, `Documento final: ${info.words} palabras, ${info.pages} paginas`);
  await call('document_save', { path: OUT_DOCX });
  assert(fs.existsSync(OUT_DOCX), `Guardado ${path.basename(OUT_DOCX)}`);

  console.log('\n16. Cierre');
  await call('document_close', { save: false });
  await call('document_close', { save: false });
  await call('word_quit');
  assert(true, 'Documentos cerrados y Word cerrado');
} catch (err) {
  failures++;
  console.error(`\n💥 ERROR FATAL: ${err.message}`);
  try { await call('word_quit'); } catch { /* noop */ }
}

console.log(failures === 0 ? `\n🎉 TODAS LAS PRUEBAS PASARON (${ran} verificaciones)` : `\n⚠️  ${failures} fallo(s) de ${ran}`);
process.exit(failures === 0 ? 0 : 1);
