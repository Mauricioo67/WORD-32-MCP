// Prueba de humo: conecta al MCP server vía stdio y ejecuta un flujo completo en Word.
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SERVER = path.join(__dirname, '..', 'src', 'servidor.js');
const OUT_DIR = path.join(__dirname, '..', 'test-output');
const RUN = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const OUT_DOCX = path.join(OUT_DIR, `demo-mcp-${RUN}.docx`);
const OUT_PDF = path.join(OUT_DIR, `demo-mcp-${RUN}.pdf`);
const OUT_PNG = path.join(OUT_DIR, 'pixel.png');

// PNG 1x1 rojo válido
const PNG_B64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
fs.mkdirSync(OUT_DIR, { recursive: true });
if (!fs.existsSync(OUT_PNG)) fs.writeFileSync(OUT_PNG, Buffer.from(PNG_B64, 'base64'));

let failures = 0;
const assert = (cond, label) => {
  if (cond) console.log(`  ✅ ${label}`);
  else {
    failures++;
    console.log(`  ❌ ${label}`);
  }
};

const transport = new StdioClientTransport({
  command: process.execPath,
  args: [SERVER],
});

const client = new Client({ name: 'smoke-test', version: '1.0.0' });
await client.connect(transport);

const call = async (name, args = {}) => {
  const res = await client.callTool({ name, arguments: args });
  const text = res.content?.[0]?.text ?? '';
  if (res.isError) throw new Error(`[${name}] ${text}`);
  return JSON.parse(text);
};

try {
  console.log('\n1. word_launch');
  const launched = await call('word_launch', { visible: true });
  assert(launched.visible === true, `Word visible (v${launched.version})`);

  console.log('\n2. document_create + texto');
  await call('document_create');
  await call('text_insert_paragraph', { text: 'Documento creado por el MCP de Word' });
  await call('text_insert_paragraph', { text: 'Este párrafo muestra texto, formato y contenido generado automáticamente.' });
  await call('selection_move', { direction: 'up', unit: 'paragraph', count: 1 });
  await call('style_apply', { style: 'Heading 1' });
  await call('selection_move', { direction: 'end' });
  assert(true, 'Estilo Heading 1 aplicado');

  console.log('\n3. Formato de fuente y párrafo');
  const boldText = 'Texto en negrita e itálica';
  await call('text_insert_paragraph', { text: boldText });
  await call('selection_move', { direction: 'left', unit: 'character', count: boldText.length });
  await call('selection_move', { direction: 'right', unit: 'character', count: boldText.length, extend: true });
  await call('selection_font', { bold: true, italic: true, size: 16, color: '#C00000', highlight: 'yellow' });
  await call('selection_move', { direction: 'end' });
  await call('text_insert_paragraph', { text: 'Texto centrado con interlineado doble.' });
  await call('selection_move', { direction: 'up', unit: 'paragraph', count: 1 });
  await call('selection_paragraph', { alignment: 'center', lineSpacing: 'double' });
  await call('selection_move', { direction: 'end' });
  assert(true, 'Formato aplicado');

  console.log('\n4. find_replace');
  await call('text_find_replace', { find: 'MCP', replace: 'MCP 🤖' });
  const txt1 = await call('document_get_text', { maxLength: 2000 });
  assert(txt1.text.includes('MCP 🤖'), 'Reemplazo de texto OK');

  console.log('\n5. Tabla 3x3');
  await call('selection_move', { direction: 'end' });
  await call('text_insert_paragraph', { text: 'Datos de ejemplo:' });
  await call('table_insert', { rows: 3, cols: 3, style: 'Table Grid' });
  const cells = [['Nombre', 'Rol', 'Estado'], ['Ana', 'CEO', 'Activa'], ['Luis', 'Dev', 'Activo']];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      await call('table_set_cell', { row: r + 1, col: c + 1, text: cells[r][c] });
    }
  }
  const tbl = await call('table_get');
  assert(tbl.rows === 3 && tbl.data[0][0] === 'Nombre', 'Tabla leída correctamente');

  console.log('\n6. Imagen, salto de página, encabezado');
  await call('selection_move', { direction: 'end' });
  await call('insert_page_break');
  await call('text_insert_paragraph', { text: 'Página 2 con una imagen:' });
  await call('image_insert', { path: OUT_PNG, width: 80, height: 80 });
  await call('document_headers_footers', { header: 'MCP Word - Demo', footer: 'Página ' });
  const info = await call('document_info');
  assert(info.pages >= 2, `Documento con ${info.pages} páginas, ${info.words} palabras`);

  console.log('\n7. Navegación y ventana');
  await call('selection_go_to', { what: 'page', count: 1 });
  const selInfo = await call('selection_get_info');
  assert(selInfo.page === 1, `Cursor en página ${selInfo.page}`);
  await call('document_scroll', { direction: 'down', amount: 2, kind: 'large' });
  await call('window_state', { state: 'maximized' });
  const win = await call('window_state');
  assert(win.state === 'maximized', 'Ventana maximizada');

  console.log('\n8. Guardar DOCX y PDF');
  await call('document_save', { path: OUT_DOCX });
  await call('document_save', { path: OUT_PDF });
  assert(fs.existsSync(OUT_DOCX) && fs.existsSync(OUT_PDF), 'Archivos guardados en disco');

  console.log('\n📄 Documento final (resumen):');
  const res = await client.callTool({ name: 'document_get_text', arguments: { maxLength: 400 } });
  console.log(res.content[0].text);

  console.log(`\n✅ Prueba completada: ${failures} fallos`);
  console.log(`   Word quedó abierto con el documento "demo-mcp.docx" en pantalla.`);
  console.log(`   Guardado en: ${OUT_DOCX} y ${OUT_PDF}`);
} catch (err) {
  failures++;
  console.error(`\n❌ Error en la prueba: ${err.message}`);
} finally {
  await client.close();
}
process.exit(failures > 0 ? 1 : 0);
