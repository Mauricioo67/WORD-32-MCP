// Prueba del flujo IMRyD / APA 7: valida las herramientas que usa la skill imryd-apa7.
// Ejecutar: node test/apa-imryd-test.js
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SERVER = path.join(__dirname, '..', 'src', 'servidor.js');
const OUT_DIR = path.join(__dirname, '..', 'test-output');
const RUN = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const OUT_DOCX = path.join(OUT_DIR, `imryd-apa-${RUN}.docx`);
const OUT_PDF = path.join(OUT_DIR, `imryd-apa-${RUN}.pdf`);

fs.mkdirSync(OUT_DIR, { recursive: true });

let failures = 0;
const assert = (cond, label) => {
  if (cond) console.log(`  ✅ ${label}`);
  else {
    failures++;
    console.log(`  ❌ ${label}`);
  }
};
const approx = (v, target, tol = 1) => Math.abs(v - target) <= tol;

const transport = new StdioClientTransport({ command: process.execPath, args: [SERVER] });
const client = new Client({ name: 'imryd-apa-test', version: '1.0.0' });
await client.connect(transport);

const call = async (name, args = {}) => {
  const res = await client.callTool({ name, arguments: args });
  const text = res.content?.[0]?.text ?? '';
  if (res.isError) throw new Error(`[${name}] ${text}`);
  return JSON.parse(text);
};

try {
  console.log('\n1. word_launch + document_create');
  const launched = await call('word_launch', { visible: true });
  assert(launched.visible === true, 'Word visible');
  await call('document_create');
  assert(true, 'Documento creado');

  console.log('\n2. page_setup (márgenes 2.5 cm = 70.9 pt)');
  const ps = await call('page_setup', {
    orientation: 'portrait',
    marginTop: 70.9, marginBottom: 70.9, marginLeft: 70.9, marginRight: 70.9,
  });
  assert(approx(ps.marginTop, 70.9), `Margen superior ≈ 70.9pt (obtuvimos ${ps.marginTop})`);
  assert(approx(ps.marginLeft, 70.9), `Margen izquierdo ≈ 70.9pt (obtuvimos ${ps.marginLeft})`);

  console.log('\n3. header_page_number (APA 7: número arriba derecha)');
  const hdr = await call('header_page_number');
  assert(hdr.ok === true, 'Campo PAGE insertado en encabezado');

  console.log('\n4. style_modify (Normal: TNR 12, interlineado doble)');
  await call('style_modify', {
    style: 'Normal',
    font: { name: 'Times New Roman', size: 12 },
    paragraph: { alignment: 'left', lineSpacing: 'double', spaceBefore: 0, spaceAfter: 0 },
  });
  assert(true, 'Estilo Normal modificado a APA');

  console.log('\n5. insert_formatted_paragraph: portada y cuerpo');
  await call('insert_formatted_paragraph', {
    text: 'El bullying escolar: consecuencias y factores de riesgo',
    bold: true, alignment: 'center', firstLineIndent: 0,
  });
  await call('insert_formatted_paragraph', {
    text: 'El bullying escolar se define como un comportamiento agresivo reiterado que implica un desequilibrio de poder.',
    firstLineIndent: 36,
  });
  await call('selection_move', { direction: 'up', unit: 'paragraph', count: 1 }); // entrar al párrafo insertado
  const pfBody = await call('paragraph_get');
  assert(approx(pfBody.firstLineIndent, 36, 0.6), `Sangría primera línea 36pt (obtuvimos ${pfBody.firstLineIndent})`);
  assert(pfBody.lineSpacing >= 20, `Interlineado doble heredado (LineSpacing ${pfBody.lineSpacing}pt)`);

  console.log('\n6. Sangría francesa en referencias (hanging indent)');
  await call('insert_formatted_paragraph', {
    text: 'Caicedo Bohórquez, L. X., y Fernández Guayana, T. G. (2022). Consecuencias del bullying en la formación de estudiantes en edad escolar. Revista Ensayos Pedagógicos, 17(2), 161-179.',
    leftIndent: 36, firstLineIndent: -36,
  });
  await call('selection_move', { direction: 'up', unit: 'paragraph', count: 1 });
  const pfRef = await call('paragraph_get');
  assert(approx(pfRef.leftIndent, 36, 0.6), `LeftIndent 36pt (obtuvimos ${pfRef.leftIndent})`);
  assert(approx(pfRef.firstLineIndent, -36, 0.6), `FirstLineIndent -36pt (obtuvimos ${pfRef.firstLineIndent})`);

  console.log('\n7. Tabla con formato APA (table_apa_format)');
  await call('text_insert_paragraph', { text: 'Tabla 1' });
  await call('table_insert', { rows: 3, cols: 4 });
  await call('table_set_cell', { row: 1, col: 1, text: 'Estudio' });
  await call('table_set_cell', { row: 1, col: 2, text: 'Año' });
  await call('table_set_cell', { row: 1, col: 3, text: 'N' });
  await call('table_set_cell', { row: 1, col: 4, text: 'Conclusión' });
  await call('table_set_cell', { row: 2, col: 1, text: 'Chávez Moya et al.' });
  await call('table_set_cell', { row: 2, col: 2, text: '2026' });
  await call('table_set_cell', { row: 3, col: 1, text: 'Vásquez Ramírez' });
  const apa = await call('table_apa_format');
  assert(apa.formatted === true, `Tabla ${apa.table} con formato APA`);

  console.log('\n8. cursor_after_last_table + document_info');
  await call('cursor_after_last_table');
  const info = await call('document_info');
  assert(info.pages >= 1, `Páginas: ${info.pages}`);
  assert(info.words > 20, `Palabras: ${info.words}`);
  assert(info.tables >= 1, `Tablas: ${info.tables}`);

  console.log('\n9. Guardar .docx y .pdf');
  await call('document_save', { path: OUT_DOCX });
  assert(fs.existsSync(OUT_DOCX), `Guardado ${path.basename(OUT_DOCX)}`);
  await call('document_save', { path: OUT_PDF });
  assert(fs.existsSync(OUT_PDF), `Exportado ${path.basename(OUT_PDF)}`);

  console.log('\n10. Limpieza');
  await call('document_close', { save: false });
  await call('word_quit');
  assert(true, 'Documento cerrado y Word cerrado');
} catch (err) {
  failures++;
  console.error(`\n💥 ERROR FATAL: ${err.message}`);
  try { await call('word_quit'); } catch { /* noop */ }
}

console.log(failures === 0 ? '\n🎉 TODAS LAS PRUEBAS PASARON' : `\n⚠️  ${failures} fallo(s)`);
process.exit(failures === 0 ? 0 : 1);
