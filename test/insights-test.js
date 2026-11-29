// Prueba de las mejoras de arquitectura y analisis:
// autocorrect_set, document_outline, paragraph_list, page_get_text,
// readability_stats, header_format, document_batch y timeout por operacion.
// Ejecutar: node test/insights-test.js
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SERVER = path.join(__dirname, '..', 'src', 'servidor.js');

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
const client = new Client({ name: 'insights-test', version: '1.0.0' });
await client.connect(transport);

const call = async (name, args = {}) => {
  const res = await client.callTool({ name, arguments: args });
  const text = res.content?.[0]?.text ?? '';
  if (res.isError) throw new Error(`[${name}] ${text}`);
  return JSON.parse(text);
};

try {
  console.log('\n1. Corrector automatico (protege el texto academico)');
  await call('word_launch', { visible: true });
  const ac = await call('autocorrect_set', { enable: false });
  assert(ac.autocorrect === false, `AutoCorreccion desactivada (${ac.applied} propiedades)`);
  await call('autocorrect_set', { enable: true });
  await call('autocorrect_set', { enable: false });

  console.log('\n2. Estructura del documento (document_outline)');
  const batch = await call('document_batch', {
    operations: [
      { command: 'document_create', args: {} },
      { command: 'style_modify', args: { style: 'Normal', font: { name: 'Times New Roman', size: 12 } } },
      { command: 'insert_formatted_paragraph', args: { text: 'Introduccion', bold: true, alignment: 'center', firstLineIndent: 0, style: 'Heading 1' } },
      { command: 'insert_formatted_paragraph', args: { text: 'El bullying escolar afecta al rendimiento academico de los estudiantes Catch.', firstLineIndent: 36 } },
      { command: 'insert_formatted_paragraph', args: { text: 'Metodos', bold: true, alignment: 'center', firstLineIndent: 0, style: 'Heading 1' } },
      { command: 'insert_formatted_paragraph', args: { text: 'Se consultaron las bases Google Scholar y SciELO.', firstLineIndent: 36 } },
      { command: 'insert_page_break', args: {} },
      { command: 'insert_formatted_paragraph', args: { text: 'Resultados', bold: true, alignment: 'center', firstLineIndent: 0, style: 'Heading 1' } },
      { command: 'insert_formatted_paragraph', args: { text: 'La prevalencia alcanza el 25 % segun los estudios revisados.', firstLineIndent: 36 } },
    ],
  });
  assert(batch.succeeded === 9, `document_batch ejecuto ${batch.succeeded}/9 operaciones`);
  assert(Array.isArray(batch.results) && batch.results.every((r) => r.ok), 'Todos los pasos devolvieron ok');

  const outline = await call('document_outline');
  assert(outline.count >= 3, `document_outline encontro ${outline.count} encabezados`);
  assert(
    outline.outline.some((o) => o.text.includes('Introduccion')),
    'Encabezado "Introduccion" detectado'
  );
  assert(
    outline.outline.some((o) => o.page === 2),
    'Encabezado de la pagina 2 localizado'
  );

  console.log('\n3. Auditoria de parrafos (paragraph_list)');
  const paras = await call('paragraph_list', { limit: 10 });
  assert(paras.count >= 5, `paragraph_list devolvio ${paras.count} parrafos de ${paras.total}`);
  const body = paras.paragraphs.find((p) => p.text.includes('bullying'));
  assert(body && Math.abs(body.firstLineIndent - 36) < 0.6, `Sangria de 36pt detectada en el cuerpo`);
  const heading = paras.paragraphs.find((p) => p.text.includes('Introduccion'));
  assert(heading && heading.outlineLevel < 10, `"Introduccion" con nivel de esquema ${heading.outlineLevel}`);

  console.log('\n4. Texto por paginas (page_get_text)');
  const p1 = await call('page_get_text', { fromPage: 1 });
  assert(p1.text.includes('Introduccion'), 'Pagina 1 contiene la Introduccion');
  const p2 = await call('page_get_text', { fromPage: 2 });
  assert(p2.text.includes('Resultados'), 'Pagina 2 contiene los Resultados');
  assert(p2.fromPage === 2 && p2.toPage === 2, `Rango correcto (${p2.fromPage}-${p2.toPage})`);
  const err = await call('page_get_text', { fromPage: 999 }).catch((e) => e.message);
  assert(String(err).includes('no existe'), 'Pagina inexistente devuelve error claro');

  console.log('\n5. Legibilidad (readability_stats)');
  const read = await call('readability_stats');
  assert(read.readability.Words > 0, `${read.readability.Words} palabras analizadas`);
  assert(typeof read.readability.Characters === 'number', `Caracteres: ${read.readability.Characters}`);
  assert(typeof read.readability.Paragraphs === 'number', `Parrafos: ${read.readability.Paragraphs}`);
  // Word no siempre expone Flesch: se acepta el valor nativo o la estimacion
  const flesch = read.readability.ReadingEase ?? read.readability.ReadingEaseEst;
  const grade = read.readability.FleschKincaidGrade ?? read.readability.FleschKincaidGradeEst;
  assert(typeof flesch === 'number', `Facilidad de lectura: ${flesch}`);
  assert(typeof grade === 'number', `Nivel de lectura estimado: ${grade}`);
  if (read.readability.Estimate) assert(read.readability.SyllablesEst > 0, `Silabas estimadas: ${read.readability.SyllablesEst}`);

  console.log('\n6. Numeracion de pagina (header_format)');
  await call('header_page_number');
  const hf = await call('header_format', { numberStyle: 'arabic', restart: true, start: 1, alignment: 'right' });
  assert(hf.numberStyle === 'arabic' && hf.restart === true, 'Numeracion arabica reiniciada en 1');
  const hr = await call('header_format', { numberStyle: 'lowerRoman' });
  assert(hr.numberStyle === 'lowerRoman', 'Cambio a numeros romanos pequenos');
  await call('header_format', { numberStyle: 'arabic' });

  console.log('\n7. Lote con error (document_batch resiliente)');
  const mixed = await call('document_batch', {
    stopOnError: false,
    operations: [
      { command: 'document_info', args: {} },
      { command: 'table_get', args: {} },
      { command: 'document_info', args: {} },
    ],
  });
  assert(mixed.executed === 3 && mixed.failed === 1, `3 pasos ejecutados, ${mixed.failed} fallo controlado`);
  assert(mixed.results[1].error.includes('tablas'), 'El error reporta la causa real');

  console.log('\n8. Lote con parada temprana (stopOnError)');
  const stopped = await call('document_batch', {
    stopOnError: true,
    operations: [
      { command: 'table_get', args: {} },
      { command: 'document_info', args: {} },
    ],
  });
  assert(stopped.executed === 1, `Se detuvo tras ${stopped.executed} paso(s)`);

  console.log('\n9. Timeout por operacion');
  const ok = await call('document_info', { timeoutMs: 20000 });
  assert(ok.words > 0, 'timeoutMs no rompe las llamadas normales');

  console.log('\n10. Limpieza');
  await call('autocorrect_set', { enable: true });
  await call('document_close', { save: false });
  await call('word_quit');
  assert(true, 'Word cerrado');
} catch (err) {
  failures++;
  console.error(`\n💥 ERROR FATAL: ${err.message}`);
  try { await call('word_quit'); } catch { /* noop */ }
}

console.log(failures === 0 ? `\n🎉 TODAS LAS PRUEBAS PASARON (${ran} verificaciones)` : `\n⚠️  ${failures} fallo(s) de ${ran}`);
process.exit(failures === 0 ? 0 : 1);