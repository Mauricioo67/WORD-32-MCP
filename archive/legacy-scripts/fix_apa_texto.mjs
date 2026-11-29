/*
 * Correcciones de contenido (texto) al documento APA 7 ya generado,
 * aplicadas vía el MCP de Word sobre el archivo Comparacion_MariaDB_PostgreSQL_APA7.docx.
 *
 * Uso: node fix_apa_texto.mjs
 */
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const delay = (ms) => new Promise((r) => setTimeout(r, ms));
let cc = 0;

function call(client, tool, args = {}) {
  cc++;
  return client.callTool({ name: tool, arguments: args }).then((res) => {
    const text = res.content?.[0]?.text || '';
    if (res.isError) throw new Error(`${tool}: ${text}`);
    try { return JSON.parse(text); } catch { return text; }
  });
}

let client;
const log = [];

/** find & replace con verificación */
async function fr(find, replace, matchCase = true, label) {
  try {
    const r = await call(client, 'text_find_replace', { find, replace, matchCase });
    log.push(`${r?.replaced ? 'OK ' : '-- '} ${label || find}`);
  } catch (e) {
    log.push(`ERR ${label || find}: ${e.message}`);
  }
  await delay(120);
}

async function main() {
  console.log('Conectando al servidor Word MCP...');
  const transport = new StdioClientTransport({ command: 'node', args: ['src/server.js'] });
  client = new Client({ name: 'apa-fix-texto', version: '1.0.0' });
  await client.connect(transport);
  console.log('Conectado.\n');

  await call(client, 'word_launch', { visible: true });
  await delay(2500);

  // Asegurar que el documento objetivo esté abierto
  const OUT = 'C:\\Users\\HP\\Downloads\\mcp\\Comparacion_MariaDB_PostgreSQL_APA7.docx';
  const docs = await call(client, 'document_list', {});
  const isOpen = JSON.stringify(docs).includes('Comparacion_MariaDB_PostgreSQL_APA7');
  if (!isOpen) {
    await call(client, 'document_open', { path: OUT });
    await delay(1500);
  }

  console.log('Aplicando correcciones de contenido...\n');

  // ---------- Errores factuales ----------

  // E1: aislamiento por defecto de MariaDB es READ COMMITTED, no REPEATABLE READ.
  await fr(
    'READ UNCOMMITTED, REPEATABLE READ (por defecto), SERIALIZABLE',
    'READ UNCOMMITTED, READ COMMITTED (por defecto), REPEATABLE READ, SERIALIZABLE',
    true, 'E1 aislamiento MariaDB'
  );

  // E2: MariaDB si tiene índices descendentes reales desde 10.8 (antes se ignoraban).
  await fr(
    'Funcionales\nSí\nSí (expresión libre)',
    'Funcionales\nSí\nSí (expresión libre)',
    true, 'E2a (ancla)'
  );
  await fr(
    'Hipotéticos',
    'Descendentes\nSí (reales desde 10.8)\nSí\nHipotéticos',
    true, 'E2 fila Descendentes en Tabla 3'
  );

  // E4: GITD -> GTID (errata en Replicación MariaDB)
  await fr('GTID (dominio/servidor/secuencia)', 'GTID (dominio-servidor-secuencia)', true, 'E4 GTID (formato guiones)');

  // E6: únicos VEREDICTOS válidos en Tabla 5/6
  await fr('Rediseño\nStreaming + Patroni o Citus', 'Reescritura\nStreaming + Patroni o Citus', true, 'E6 veredicto Replicación');
  await fr('Mejora\nEn PostgreSQL el DDL pasa a ser transaccional', 'Directo\nEn PostgreSQL el DDL pasa a ser transaccional', true, 'E6 veredicto DDL');
  await fr('Ganancia\nCaracterísticas que PostgreSQL agrega', 'Ajustes\nCaracterísticas que PostgreSQL agrega', true, 'E6 veredicto Ganancia');

  // E7: letra por letra coincida con el documento (con "a string_agg")
  await fr(
    'aproximadamente el ochenta por ciento del esfuerzo real',
    'la mayor parte del esfuerzo restante',
    true, 'E7 cuantificación inconsistente'
  );

  // ---------- E8: redacción / técnica ----------
  await fr(
    'hace de VACUUM/autovacuum una pieza operativa clave',
    'hace de VACUUM y autovacuum una pieza operativa clave',
    true, 'E8a VACUUM y autovacuum'
  );
  await fr(
    'MVCC sin undo segments',
    'MVCC sin segmentos de deshacer',
    true, 'E8b MVCC sin segmentos de deshacer'
  );
  await fr(
    'protocolos incompatibles',
    'protocolos incompatibles entre motores',
    true, 'E8c protocolos incompatibles entre motores'
  );
  await fr(
    'concommunity mayor',
    'con comunidad mayor',
    false, 'E8d errata comunidad'
  );
  await fr(
    'esquema rígido y relaciones por claves',
    'esquema rígido y relaciones entre tablas por claves',
    true, 'E8e relaciones entre tablas'
  );
  await fr(
    'Mitigada con PgBouncer',
    'mitigada con poolers de conexiones como PgBouncer',
    true, 'E8f poolers'
  );
  await fr(
    'más RAM por conexión (mitigada con PgBouncer)',
    'más RAM por conexión (mitigada con poolers de conexiones como PgBouncer)',
    true, 'E8f-bis poolers en Arquitectura'
  );
  await fr(
    'E/S asíncrona (18) que mejora lecturas secuenciales',
    'E/S asíncrona (versión 18) que mejora las lecturas secuenciales',
    true, 'E8g versión 18 redacción'
  );
  await fr(
    'MariaDB suele tener menor latencia base',
    'MariaDB puede ofrecer menor latencia base',
    true, 'E8h MariaDB puede ofrecer'
  );
  await fr(
    'PostgreSQL suele superar',
    'PostgreSQL suele tener ventaja',
    true, 'E8i PostgreSQL suele tener ventaja'
  );
  await fr(
    'no tienen equivalente en MariaDB',
    'no tienen equivalente directo en MariaDB',
    true, 'E8j equivalente directo'
  );
  await fr(
    'no tienen equivalente en el destino',
    'sin equivalente en el destino',
    true, 'E8k veredictos sin equivalente'
  );
  await fr(
    'o sin equivalente en el destino',
    'o sin equivalente en el destino (usados en las tablas)',
    true, 'E8l nota sobre veredictos'
  );
  await fr(
    'se reescriben como UPDATE FROM',
    'se reescribe como UPDATE ... FROM',
    true, 'E8m UPDATE FROM (número)'
  );
  await fr(
    'UPDATE FROM',
    'UPDATE ... FROM',
    true, 'E8m-bis UPDATE ... FROM (resto)'
  );
  await fr(
    'un ecosistema más homogéneo y con comunidad mayor',
    'un ecosistema más homogéneo y con una comunidad más amplia',
    true, 'E8n comunidad más amplia'
  );

  // ---------- E9: referencias APA ----------
  await fr(
    'PostgreSQL Global Development Group. (2026). PostgreSQL 18 released.',
    'PostgreSQL Global Development Group. (2025). PostgreSQL 18 released.',
    true, 'E9a fecha PG18 = 2025'
  );

  // ---------- E10: tabla 6 completa el veredicto ----------
  await fr(
    'PostGIS, Citus, TimescaleDB, pgvector',
    'PostGIS, Citus, TimescaleDB, pgvector',
    true, 'E10a (ancla tabla 6)'
  );
  await fr(
    'GIS básico nativo; vector propio en 12.x',
    'MariaDB tiene GIS básico nativo y vector propio en 12.x',
    true, 'E10b nota completa tabla 6'
  );

  // ---------- Palabras clave en cursiva (APA: "Palabras clave:" en cursiva) ----------
  try {
    await call(client, 'find_next', { find: 'Palabras clave:', matchCase: true });
    await delay(100);
    await call(client, 'selection_font', { italic: true });
    await delay(80);
    log.push('OK  Palabras clave: en cursiva');
  } catch (e) {
    log.push(`ERR Palabras clave cursiva: ${e.message}`);
  }

  // ---------- Guardar ----------
  console.log('Guardando...');
  await call(client, 'document_save', {});
  await delay(600);

  console.log('\n=== RESULTADO DE LAS CORRECCIONES ===');
  for (const l of log) console.log(l);
  console.log('\nOperaciones MCP:', cc);

  await client.close();
}

main().catch(async (e) => {
  console.error('ERROR:', e.message);
  try { await client?.close(); } catch { }
  process.exit(1);
});
