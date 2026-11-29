/*
 * Genera "Tabla Comparativa MariaDB vs PostgreSQL.docx": una tabla maestra con los
 * 15 aspectos solicitados (Aspecto | MariaDB | PostgreSQL | Migración directa o con cambios).
 * Uso: node gen_tabla_comparacion.mjs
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

// ---------- Datos: 15 aspectos ----------
// [aspecto, mariaDb, postgreSql, migracion]
const DATA = [
  [
    '1. Modelo de base de datos',
    'RDBMS relacional puro; capacidades extra (JSON, GIS, vectores) sobre tablas clásicas.',
    'ORDBMS objeto-relacional: tipos de usuario, dominios, arreglos, herencia de tablas.',
    'Directo: el modelo relacional base es compatible; los tipos avanzados de PostgreSQL requieren adaptación.',
  ],
  [
    '2. Licencia',
    'GPLv2 con FOSS License Exception; opciones comerciales de MariaDB plc.',
    'PostgreSQL License (tipo BSD/MIT), muy permisiva.',
    'Directo: ambas gratuitas y de código abierto; sin impacto técnico.',
  ],
  [
    '3. Arquitectura',
    'Servidor multihilo (un hilo por conexión); motores de almacenamiento conectables por tabla.',
    'Multiproceso (un proceso por conexión); motor único heap+WAL, extensible con extensiones.',
    'Requiere cambios: modelo de memoria y conexión distinto; ajustar pools (PgBouncer) y configuración.',
  ],
  [
    '4. Motores de almacenamiento',
    'InnoDB (por defecto), Aria, MyRocks, ColumnStore, Spider, Connect, S3, Sequence, DuckDB (13.0).',
    'Un único motor (heap) con métodos de índice conectables; Citus, TimescaleDB y pgvector como extensiones.',
    'Requiere cambios: MyRocks/ColumnStore/Spider no existen en PostgreSQL; se sustituyen con Citus, TimescaleDB o DuckDB FDW.',
  ],
  [
    '5. Compatibilidad con SQL',
    'Dialecto MySQL con extensiones (ON DUPLICATE KEY, REPLACE, AUTO_INCREMENT, modo Oracle).',
    'Gran adherencia al estándar SQL (CTEs, ventanas, MERGE, RETURNING, JSONB/SQL:JSON).',
    'Con cambios: reescribir sintaxis MySQL (backticks, LIMIT x,y, GROUP_CONCAT, ON DUPLICATE KEY).',
  ],
  [
    '6. Transacciones y ACID',
    'ACID con InnoDB; READ COMMITTED por defecto; DDL no transaccional.',
    'ACID completo; SERIALIZABLE real (SSI); DDL transaccional.',
    'Directo: transacciones equivalentes; gana DDL transaccional y SSI al pasar a PostgreSQL.',
  ],
  [
    '7. Índices',
    'B-tree, full-text, espaciales, funcionales, vectoriales (12.x), hipotéticos (VIDEX).',
    'B-tree, Hash, GiST, SP-GiST, GIN, BRIN, parciales, funcionales, HNSW (pgvector), HypoPG.',
    'Directo los B-tree; requieren cambios full-text (tsvector) y no hay parciales/GIN/BRIN en MariaDB.',
  ],
  [
    '8. Vistas',
    'Vistas estándar actualizables; sin vistas materializadas nativas (se emulan).',
    'Vistas estándar, security_invoker y vistas materializadas nativas con refresco concurrente.',
    'Directo las simples; las materializadas son ganancia al ir a PostgreSQL (no existen en MariaDB).',
  ],
  [
    '9. Procedimientos almacenados',
    'SQL/PSM estilo MySQL; emulación parcial de PL/SQL (modo Oracle); sin paquetes.',
    'PL/pgSQL y lenguajes externos (Python, Perl, Tcl, v8, R); procedimientos con transacciones internas.',
    'Reescritura completa: la gramática SQL/PSM no compila en PL/pgSQL; principal coste de migración.',
  ],
  [
    '10. Funciones y disparadores',
    'Funciones SQL/PSM y UDFs en C; triggers solo a nivel de fila (BEFORE/AFTER).',
    'Funciones multi-lenguaje con RETURNS TABLE y sobrecarga; triggers de fila, sentencia, TRUNCATE, diferibles y de DDL.',
    'Con cambios: triggers de fila se portan con esfuerzo mínimo; los avanzados no tienen equivalente en MariaDB.',
  ],
  [
    '11. Restricciones de integridad',
    'PK, UNIQUE, FK (solo InnoDB), CHECK (10.2+), columnas generadas; ENUM por tabla.',
    'Todo lo anterior más dominios, exclusion constraints, FKs DEFERRABLE y ENUM global.',
    'Directo lo básico; dominios, exclusion y FKs diferibles son ganancias exclusivas de PostgreSQL.',
  ],
  [
    '12. Usuarios y permisos',
    'Usuarios usuario@host; roles (10.0.5+); privilegios globales/tabla/columna; sin RLS.',
    'Roles unificados con atributos; permisos por objeto y columna; Row-Level Security nativo.',
    'Con cambios: mapear usuario@host a roles; la seguridad por fila (RLS) no existe en MariaDB.',
  ],
  [
    '13. Replicación y respaldo',
    'Binlog asíncrona/semisíncrona, GTID, multi-source, Galera (multi-maestro); mariadb-dump/backup.',
    'Streaming físico síncrono/asíncrono, replicación lógica nativa (10+); pg_dump, pg_basebackup, pgBackRest.',
    'Requiere rediseño: protocolos incompatibles; usar pgloader, Debezium o pg_chameleon para migrar datos.',
  ],
  [
    '14. Extensiones disponibles',
    'Motores y plugins (ColumnStore, Spider, OQGRAPH, S3, DuckDB); MaxScale; UDFs en C.',
    'Más de 1 500 extensiones (PostGIS, Citus, TimescaleDB, pgvector, pg_cron, orafce) y FDWs.',
    'Con cambios: el ecosistema de PostgreSQL es mucho más amplio; cada plugin MariaDB busca equivalente.',
  ],
  [
    '15. Rendimiento y escalabilidad',
    'Multihilo eficiente en OLTP ligero; Galera para multi-maestro; ColumnStore/MyRocks especializados.',
    'Parallel query, JIT, AIO (18); Citus para sharding horizontal; mayor RAM por conexión (PgBouncer).',
    'Con cambios: el patrón de escalado cambia (réplicas+Citus vs Galera+Spider); re-evaluar planes y tuning.',
  ],
];

async function insertMasterTable() {
  const cols = 4;
  const rows = DATA.length + 1;
  await call(client, 'table_insert', { rows, cols });
  await delay(400);

  // Encabezados
  const headers = ['Aspecto', 'MariaDB', 'PostgreSQL', 'Migración'];
  for (let j = 0; j < cols; j++) {
    await call(client, 'table_set_cell', { row: 1, col: j + 1, text: headers[j] });
    await delay(15);
  }
  // Filas
  for (let i = 0; i < DATA.length; i++) {
    for (let j = 0; j < cols; j++) {
      await call(client, 'table_set_cell', { row: i + 2, col: j + 1, text: DATA[i][j] });
      await delay(12);
    }
  }

  // Anchos de columna (en puntos): total útil ~468 pt (A4 vertical con márgenes 1")
  const widths = [95, 125, 125, 123];
  for (let j = 0; j < cols; j++) {
    try { await call(client, 'cell_format', { row: 1, col: j + 1, width: widths[j] }); await delay(60); } catch { }
  }

  // Formato de tabla APA (bordes horizontales) + tipografía
  await call(client, 'table_apa_format', {});
  await delay(200);

  // Encabezado de tabla con fondo y negrita (mejor legibilidad que APA estricto)
  for (let j = 0; j < cols; j++) {
    try { await call(client, 'cell_format', { row: 1, col: j + 1, bold: true, backgroundColor: '#2E5E8C' }); await delay(60); } catch { }
  }
  // Fuente blanca del encabezado: cell_format no soporta color de fuente -> selección por fila 1
  try {
    await call(client, 'selection_go_to', { what: 'page', which: 1 });
    await delay(80);
    await call(client, 'find_next', { find: 'Aspecto', matchCase: true });
    await delay(80);
    // seleccionar la celda completa
    await call(client, 'selection_move', { direction: 'left', unit: 'cell', count: 1 });
    await call(client, 'selection_font', { color: '#FFFFFF' });
    await delay(60);
  } catch { }

  await call(client, 'cursor_after_last_table', {});
  await delay(80);
  await call(client, 'text_insert_paragraph', { text: '' });
  await delay(50);
}

async function main() {
  console.log('Conectando al servidor Word MCP...');
  const transport = new StdioClientTransport({ command: 'node', args: ['src/server.js'] });
  client = new Client({ name: 'tabla-comparacion', version: '1.0.0' });
  await client.connect(transport);
  console.log('Conectado.\n');

  await call(client, 'word_launch', { visible: true });
  await delay(2500);
  try { await call(client, 'document_close', { save: false }); await delay(600); } catch { }
  await call(client, 'document_create', {});
  await delay(700);

  // Base del documento
  console.log('Configurando página y estilos...');
  await call(client, 'selection_select_all', {});
  await call(client, 'selection_font', { name: 'Calibri', size: 11 });
  await delay(100);
  await call(client, 'selection_paragraph', { lineSpacing: 'single', spaceBefore: 0, spaceAfter: 4, alignment: 'left' });
  await delay(100);
  await call(client, 'page_setup', { orientation: 'portrait', marginTop: 54, marginBottom: 54, marginLeft: 54, marginRight: 54 });
  await delay(100);

  const T = { name: 'Calibri', size: 11 };
  try { await call(client, 'style_modify', { style: 'Normal', font: T, paragraph: { alignment: 'left', lineSpacing: 'single', spaceBefore: 0, spaceAfter: 4 } }); await delay(500); } catch { }
  try {
    await call(client, 'style_modify', {
      style: 'Heading 1', font: { name: 'Calibri', size: 15, bold: true, color: '#1F3864' },
      paragraph: { alignment: 'left', lineSpacing: 'single', spaceBefore: 0, spaceAfter: 6 },
    });
    await delay(500);
  } catch { }
  try {
    await call(client, 'style_modify', {
      style: 'Heading 2', font: { name: 'Calibri', size: 12, bold: true, color: '#2E5E8C' },
      paragraph: { alignment: 'left', lineSpacing: 'single', spaceBefore: 8, spaceAfter: 4 },
    });
    await delay(500);
  } catch { }

  // Título
  console.log('Título e introducción...');
  await call(client, 'insert_formatted_paragraph', {
    text: 'Tabla Comparativa: MariaDB vs. PostgreSQL',
    style: 'Heading 1', alignment: 'left',
  });
  await delay(60);
  await call(client, 'insert_formatted_paragraph', {
    text: 'Comparación de los sistemas gestores de bases de datos MariaDB 12.3 LTS y PostgreSQL 18 según los quince aspectos solicitados. La columna "Migración" indica si la característica se porta de forma directa o si requiere cambios entre ambos motores.',
    style: 'Normal',
  });
  await delay(60);

  // Tabla maestra
  console.log('Insertando tabla maestra (15 aspectos x 4 columnas)...');
  await insertMasterTable();

  // Leyenda de la columna de migración
  console.log('Leyenda y nota final...');
  await call(client, 'insert_formatted_paragraph', {
    text: 'Leyenda de la columna "Migración"',
    style: 'Heading 2',
  });
  await delay(40);
  const leyenda = [
    'Directo: la característica se porta sin cambios o con ajustes triviales de sintaxis.',
    'Con cambios / Requiere cambios: funciona en ambos motores, pero hay que reescribir sintaxis, configuración o sustituir componentes.',
    'Reescritura / Rediseño: no existe equivalente directo; hay que reescribir la lógica o rediseñar la arquitectura.',
    'Ganancia: la característica existe solo en el motor de destino y se obtiene al migrar hacia él.',
  ];
  for (const l of leyenda) {
    await call(client, 'insert_formatted_paragraph', { text: '• ' + l, style: 'Normal' });
    await delay(30);
  }
  await call(client, 'insert_formatted_paragraph', {
    text: 'Conclusión. Migrar de MariaDB a PostgreSQL es más directo que el camino inverso: el esquema y los datos se portan con esfuerzo bajo o medio (pgloader), mientras que el coste real se concentra en los procedimientos almacenados, los disparadores avanzados y la sustitución de motores o extensiones específicas.',
    style: 'Normal',
  });
  await delay(60);

  // Guardar docx y exportar PDF
  const DOCX = 'C:\\Users\\HP\\Downloads\\mcp\\Tabla_Comparativa_MariaDB_PostgreSQL.docx';
  const PDF = 'C:\\Users\\HP\\Downloads\\mcp\\Tabla_Comparativa_MariaDB_PostgreSQL.pdf';
  console.log('Guardando...');
  await call(client, 'document_save', { path: DOCX });
  await delay(800);

  const info = await call(client, 'document_info', {});
  console.log('\n=== DOCUMENTO GENERADO ===');
  console.log('Archivo:', DOCX);
  console.log('Páginas:', info.pages, '| Tablas:', info.tables, '| Palabras:', info.words);
  console.log('Operaciones MCP:', cc);

  await client.close();
}

main().catch(async (e) => {
  console.error('ERROR:', e.message);
  try { await client?.close(); } catch { }
  process.exit(1);
});
