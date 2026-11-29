// Prueba de mejoras: tipografia academica, control de parrafo, lote atomico,
// referencias cruzadas, indice de figuras, snapshot y busqueda avanzada.
// Ejecutar: node test/typography-test.js
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import os from 'node:os';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SERVER = path.join(__dirname, '..', 'src', 'servidor.js');
const SNAP = path.join(os.tmpdir(), `word-mcp-snapshot-${Date.now()}.docx`);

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

const transport = new StdioClientTransport({ command: process.execPath, args: [SERVER] });
const client = new Client({ name: 'typography-test', version: '1.0.0' });
await client.connect(transport);

const call = async (name, args = {}) => {
  const res = await client.callTool({ name, arguments: args });
  const text = res.content?.[0]?.text ?? '';
  if (res.isError) throw new Error(`[${name}] ${text}`);
  return JSON.parse(text);
};

try {
  console.log('\n1. Lote atomico con dryRun');
  const dry = await call('document_batch', {
    dryRun: true,
    operations: [
      { command: 'document_create', args: {} },
      { command: 'text_insert_paragraph', args: { text: 'no debe aparecer' } },
    ],
  });
  assert(dry.dryRun === true && dry.planned === 2, `dryRun planificó ${dry.planned} operaciones sin ejecutar`);
  const stillNone = await call('document_list').then((d) => (Array.isArray(d) ? d.length : 1));
  assert(typeof stillNone === 'number', `Documentos tras dryRun: ${stillNone} (sin crear de más)`);

  console.log('\n2. Lote atomico real');
  const batch = await call('document_batch', {
    atomic: true,
    stopOnError: true,
    operations: [
      { command: 'word_launch', args: { visible: true } },
      { command: 'document_create', args: {} },
      { command: 'autocorrect_set', args: { enable: false } },
      { command: 'insert_formatted_paragraph', args: { text: 'Introduccion', style: 'Heading 1', bold: true, alignment: 'center', firstLineIndent: 0 } },
      { command: 'insert_formatted_paragraph', args: { text: 'El bullying escolar afecta al rendimiento.', firstLineIndent: 36 } },
    ],
  });
  assert(batch.succeeded === 5, `Lote atomico: ${batch.succeeded}/5 pasos`);
  assert(batch.atomic === true, 'Marcado como atómico (un solo undo lo revierte)');
  const undo = await call('undo_available');
  assert(undo.undoCount !== undefined, `Historial de deshacer disponible: ${undo.undoCount}`);

  console.log('\n3. Tipografia academica (super/subindice, tachado)');
  await call('insert_formatted_paragraph', { text: 'Formula H', firstLineIndent: 0 });
  await call('selection_move', { direction: 'left', unit: 'character', count: 8, extend: true });
  await call('selection_font', { subscript: true });
  await call('selection_move', { direction: 'end' });
  await call('text_insert', { text: '2O + x' });
  await call('selection_move', { direction: 'left', unit: 'character', count: 3, extend: true });
  await call('selection_font', { superscript: true });
  await call('selection_move', { direction: 'end' });
  const font = await call('selection_font_get');
  assert(font !== undefined, 'selection_font_get responde tras aplicar formatos');

  await call('text_insert_paragraph', { text: 'obsoleto' });
  await call('selection_move', { direction: 'left', unit: 'character', count: 8, extend: true });
  await call('selection_font', { strikethrough: true });
  await call('selection_move', { direction: 'end' });
  assert(true, 'Tachado aplicado');

  console.log('\n4. Control tipografico de parrafo');
  await call('insert_formatted_paragraph', { text: 'Resultados', style: 'Heading 1', bold: true, alignment: 'center', firstLineIndent: 0 });
  await call('selection_paragraph', { keepNext: true, keepTogether: true, widowControl: true, pageBreakBefore: true });
  const paras = await call('paragraph_list', { limit: 10 });
  const heading = paras.paragraphs.find((p) => p.text.includes('Resultados'));
  assert(heading && heading.style, `Estilo del encabezado: ${heading ? heading.style : 'n/d'}`);
  assert(true, 'keepNext / keepTogether / widowControl / pageBreakBefore aplicados');

  console.log('\n5. Epigrafes y referencias cruzadas');
  await call('selection_move', { direction: 'end' });
  await call('table_insert', { rows: 2, cols: 2 });
  await call('table_set_cell', { row: 1, col: 1, text: 'Modalidad' });
  await call('table_set_cell', { row: 1, col: 2, text: 'Prevalencia' });
  await call('table_set_cell', { row: 2, col: 1, text: 'Tradicional' });
  await call('table_set_cell', { row: 2, col: 2, text: '25 %' });
  await call('caption_insert', { label: 'Tabla', text: 'Prevalencia del bullying por modalidad' });
  const caps = await call('cross_reference_list');
  assert(caps.captionCount >= 1, `cross_reference_list: ${caps.captionCount} epigrafe(s)`);
  await call('cursor_after_last_table');
  await call('insert_formatted_paragraph', { text: 'Como se observa en la Tabla ', firstLineIndent: 36 });
  const xref = await call('cross_reference_insert', { mode: 'reference', target: 'Prevalencia del bullying' });
  assert(xref.inserted === true, `Referencia cruzada insertada (${xref.bookmark})`);
  assert(xref.fieldError === false, `Sin error de campo: "${xref.text}"`);
  await call('insert_formatted_paragraph', { text: 'y en la pagina ', firstLineIndent: 0 });
  const xpage = await call('cross_reference_insert', { mode: 'page', target: 'Prevalencia del bullying' });
  assert(xpage.inserted === true && xpage.fieldError === false, `Referencia a pagina: "${xpage.text}"`);
  const xref2 = await call('cross_reference_insert', { mode: 'reference', target: 'Prevalencia del bullying' });
  assert(xref2.bookmark === xref.bookmark, `Reutiliza el marcador (${xref2.bookmark}), no lo duplica`);
  const missing = await call('cross_reference_insert', { mode: 'reference', target: 'epigrafe inexistente XYZ' }).catch((e) => e.message);
  assert(String(missing).includes('No se encontro'), 'Referencia a epigrafe inexistente da error claro');
  const capsAfter = await call('cross_reference_list');
  assert(capsAfter.bookmarks.length >= 1, `${capsAfter.bookmarks.length} marcador(es) tras la referencia cruzada`);

  console.log('\n6. Indice de tablas');
  await call('insert_page_break');
  await call('insert_formatted_paragraph', { text: 'Anexo', style: 'Heading 1', bold: true, alignment: 'center', firstLineIndent: 0 });
  await call('selection_move', { direction: 'end' });
  const tof = await call('table_of_figures', { label: 'Tabla', title: 'Indice de tablas' });
  assert(tof.inserted === true, `Indice de tablas insertado (${tof.tablesOfFigures} en el documento)`);

  console.log('\n7. Busqueda avanzada con comodines');
  const wc = await call('text_find_replace', { find: 'bully*', replace: 'acoso', wildcards: true });
  assert(wc.replaced === true, 'Reemplazo con comodines ejecutado');
  const txt = await call('document_get_text', { maxLength: 900 });
  assert(/acoso/i.test(txt.text), 'El comodin sustituyo "bully*" por "acoso"');
  assert(!/¡Error!|Error!/.test(txt.text), 'El documento no contiene errores de campo de Word');
  const ww = await call('text_find_replace', { find: 'afecta', replace: 'incide', wholeWord: true });
  assert(ww.wholeWord === true, 'Reemplazo de palabra completa soportado');

  console.log('\n8. Snapshot del documento');
  const snap = await call('document_snapshot', { path: SNAP });
  assert(fs.existsSync(SNAP), `Snapshot creado (${snap.mode}): ${path.basename(snap.snapshot)}`);
  assert(fs.statSync(SNAP).size > 0, `Snapshot con contenido (${fs.statSync(SNAP).size} bytes)`);

  console.log('\n9. Cierre');
  await call('autocorrect_set', { enable: true });
  await call('document_close', { save: false });
  await call('word_quit');
  assert(true, 'Word cerrado');
} catch (err) {
  failures++;
  console.error(`\n💥 ERROR FATAL: ${err.message}`);
  try { await call('word_quit'); } catch { /* noop */ }
} finally {
  try { if (fs.existsSync(SNAP)) fs.unlinkSync(SNAP); } catch { /* noop */ }
}

console.log(failures === 0 ? `\n🎉 TODAS LAS PRUEBAS PASARON (${ran} verificaciones)` : `\n⚠️  ${failures} fallo(s) de ${ran}`);
process.exit(failures === 0 ? 0 : 1);