/*
 * Genera "Comparación a profundidad entre MariaDB y PostgreSQL" en formato APA 7
 * usando el servidor MCP de Word (word-mcp). Word queda abierto para revisión.
 *
 * Uso: node gen_apa_comparacion.mjs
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

let client; // asignado en main()

async function p(text, style) {
  if (style) { await call(client, 'style_apply', { style }); await delay(50); }
  await call(client, 'text_insert_paragraph', { text: text || '' });
  await delay(25);
}

/** Párrafo de cuerpo APA: sangría de primera línea 0.5" (36 pt) y alineación izquierda. */
async function bp(text) {
  await call(client, 'insert_formatted_paragraph', { text, style: 'Normal', firstLineIndent: 36, alignment: 'left' });
  await delay(30);
}

async function pageBreak() {
  await call(client, 'insert_page_break', {});
  await delay(70);
}

/** Título de tabla APA: "Tabla N" en negrita y título en cursiva, cada uno en su párrafo. */
async function tableCaption(num, title) {
  await call(client, 'insert_formatted_paragraph', { text: `Tabla ${num}`, style: 'Normal', bold: true, alignment: 'left' });
  await delay(30);
  await call(client, 'insert_formatted_paragraph', { text: title, style: 'Normal', italic: true, alignment: 'left' });
  await delay(40);
}

/** Inserta una tabla con formato APA 7 y deja el cursor después de ella. */
async function insertTableAPA(headers, rows) {
  await call(client, 'table_insert', { rows: rows.length + 1, cols: headers.length });
  await delay(220);
  for (let j = 0; j < headers.length; j++) {
    await call(client, 'table_set_cell', { row: 1, col: j + 1, text: String(headers[j]) });
    await delay(12);
  }
  for (let i = 0; i < rows.length; i++) {
    for (let j = 0; j < rows[i].length; j++) {
      await call(client, 'table_set_cell', { row: i + 2, col: j + 1, text: String(rows[i][j]) });
      await delay(12);
    }
  }
  await call(client, 'table_apa_format', {});
  await delay(150);
  await call(client, 'cursor_after_last_table', {});
  await delay(60);
  await call(client, 'text_insert_paragraph', { text: '' });
  await delay(40);
}

async function main() {
  console.log('Conectando al servidor Word MCP...');
  const transport = new StdioClientTransport({ command: 'node', args: ['src/server.js'] });
  client = new Client({ name: 'apa7-comparacion', version: '1.0.0' });
  await client.connect(transport);
  console.log('Conectado.\n');

  await call(client, 'word_launch', { visible: true });
  await delay(2500);
  // Cierra el documento activo de una ejecución anterior (ya fue guardado) para poder sobrescribirlo
  try { await call(client, 'document_close', { save: false }); await delay(800); } catch { }
  await call(client, 'document_create', {});
  await delay(700);

  // ---------- Configuración APA 7 base ----------
  console.log('Configurando APA 7 (Times New Roman 12, doble espacio, márgenes 2.54 cm)...');
  await call(client, 'selection_select_all', {});
  await delay(150);
  await call(client, 'selection_font', { name: 'Times New Roman', size: 12 });
  await delay(150);
  await call(client, 'selection_paragraph', { lineSpacing: 'double', spaceBefore: 0, spaceAfter: 0, alignment: 'left' });
  await delay(150);
  await call(client, 'page_setup', {
    orientation: 'portrait',
    marginTop: 72, marginBottom: 72, marginLeft: 72, marginRight: 72,
  });
  await delay(150);

  // Estilos APA 7: N1 centrado negrita, N2 izquierda negrita, N3 izquierda negrita cursiva
  console.log('Modificando estilos...');
  const TNR = { name: 'Times New Roman', size: 12 };
  const styleDefs = [
    ['Normal',    TNR,                       { alignment: 'left',   lineSpacing: 'double', spaceBefore: 0, spaceAfter: 0 }],
    ['Title',     { ...TNR, bold: true },    { alignment: 'center', lineSpacing: 'double' }],
    ['Heading 1', { ...TNR, bold: true },    { alignment: 'center', lineSpacing: 'double', spaceBefore: 0, spaceAfter: 0 }],
    ['Heading 2', { ...TNR, bold: true },    { alignment: 'left',   lineSpacing: 'double' }],
    ['Heading 3', { ...TNR, bold: true, italic: true }, { alignment: 'left', lineSpacing: 'double' }],
  ];
  for (const [name, font, paragraph] of styleDefs) {
    try { await call(client, 'style_modify', { style: name, font, paragraph }); await delay(600); }
    catch (e) { console.log(`  (aviso estilo ${name}: ${e.message})`); }
  }

  // Número de página arriba a la derecha (APA 7)
  console.log('Número de página en el encabezado...');
  await call(client, 'header_page_number', {});
  await delay(200);
  await call(client, 'selection_move', { direction: 'end' });
  await delay(100);

  // ==================== PORTADA (todo centrado, APA estudiante) ====================
  console.log('Portada...');
  for (let i = 0; i < 4; i++) await p('');
  await p('Comparación a profundidad entre MariaDB y PostgreSQL', 'Title');
  await p('');
  await p('Nombre del Estudiante', null);
  await p('Departamento de Informática, Nombre de la Universidad');
  await p('Bases de Datos: Sección X');
  await p('Docente: Nombre del Docente');
  await p('');
  await p('22 de septiembre de 2026');
  // Centrar todos los párrafos de la portada (los 12 últimos párrafos desde el inicio)
  for (let i = 0; i < 12; i++) {
    try {
      await call(client, 'selection_move', { direction: 'home' });
      await call(client, 'paragraph_format_at_cursor', { alignment: 'center' });
      await call(client, 'selection_move', { direction: 'down', unit: 'paragraph', count: 1 });
      await delay(15);
    } catch { break; }
  }
  await pageBreak();

  // ==================== RESUMEN ====================
  console.log('Resumen...');
  await p('Resumen', 'Heading 1');
  await p(
    'Este trabajo compara los sistemas gestores de bases de datos MariaDB 12.3 LTS y PostgreSQL 18 ' +
    'considerando el modelo de datos, la licencia, la arquitectura, los motores de almacenamiento, la ' +
    'compatibilidad con SQL, las transacciones ACID, los índices, las vistas, los procedimientos ' +
    'almacenados, las funciones y disparadores, las restricciones de integridad, el manejo de usuarios y ' +
    'permisos, la replicación y el respaldo, las extensiones disponibles, y el rendimiento y la ' +
    'escalabilidad. Para cada aspecto se identifica qué características pueden migrarse directamente de un ' +
    'motor a otro y cuáles requieren modificaciones. Se concluye que migrar de MariaDB a PostgreSQL es más ' +
    'directo que el camino inverso, porque PostgreSQL es funcionalmente superconjunto en la mayoría de los ' +
    'casos de uso; el mayor esfuerzo se concentra en la lógica almacenada (procedimientos y disparadores) ' +
    'y en el reemplazo de motores y extensiones específicas.'
  );
  await p('');
  await p('Palabras clave: ');
  await call(client, 'text_insert', { text: 'bases de datos, MariaDB, PostgreSQL, comparación, migración' });
  await delay(60);
  await pageBreak();

  // ==================== ÍNDICE ====================
  console.log('Índice (TOC)...');
  await p('Contenido', 'Heading 1');
  await call(client, 'toc_insert', { position: 'cursor', upperLevel: 2, lowerLevel: 1 });
  await delay(300);
  await pageBreak();

  // ==================== 1. MODELO ====================
  console.log('Secciones del cuerpo...');
  await p('Modelo de Base de Datos', 'Heading 1');
  await bp('MariaDB. Sistema gestor relacional (RDBMS) clásico: datos en tablas de filas y columnas, esquema rígido y relaciones por claves. Incorporó capacidades adicionales (JSON, GIS, búsqueda vectorial desde la versión 11.6), pero el modelo sigue siendo relacional puro.');
  await bp('PostgreSQL. RDBMS de origen, definido hoy como ORDBMS (objeto-relacional). Ofrece herencia entre tablas, tipos definidos por el usuario, tipos compuestos, dominios, arreglos nativos y operadores y funciones definibles.');
  await bp('Diferencia clave. En PostgreSQL el sistema de tipos es extensible por el usuario (CREATE TYPE, CREATE DOMAIN, operadores propios); MariaDB depende de los tipos incorporados más JSON.');

  // ==================== 2. LICENCIA ====================
  await p('Licencia', 'Heading 1');
  await tableCaption(1, 'Comparación de Licenciamiento Entre Ambos Sistemas');
  await insertTableAPA(
    ['Aspecto', 'MariaDB', 'PostgreSQL'],
    [
      ['Licencia', 'GPLv2 (FOSS License Exception para conectores)', 'PostgreSQL License (tipo BSD/MIT, permisiva)'],
      ['Licencias duales', 'Sí (GPL / opciones comerciales de MariaDB plc)', 'No necesarias: licencia permisiva'],
      ['Uso en productos propietarios', 'Permitido respetando GPL o vía excepción de drivers', 'Libre, sin obligación de publicar cambios'],
    ]
  );
  await bp('Ambas son gratuitas y de código abierto. La licencia de PostgreSQL es de las más permisivas que existen; la de MariaDB es copyleft fuerte en el servidor.');

  // ==================== 3. ARQUITECTURA ====================
  await p('Arquitectura', 'Heading 1');
  await bp('MariaDB. Proceso servidor mariadbd con modelo multihilo: cada conexión es un hilo del mismo proceso. Su arquitectura de motores de almacenamiento conectables mantiene un núcleo común (parser, optimizador, replicación) y permite que cada tabla use un motor distinto (InnoDB, Aria, MyRocks, ColumnStore).');
  await bp('PostgreSQL. Un proceso por conexión (multiproceso), con procesos auxiliares (background writer, WAL writer, checkpointer, autovacuum) y memoria compartida. Utiliza un único motor de tabla (heap más WAL); la funcionalidad extra se logra con extensiones cargables. Su MVCC se apoya en VACUUM y, desde la versión 18, incorpora un subsistema de E/S asíncrona (AIO).');
  await bp('Consecuencia práctica. MariaDB reduce la memoria por conexión (útil con muchas conexiones ligeras); PostgreSQL aísla mejor las sesiones y escala en equipos grandes, a costa de más RAM por conexión (mitigada con PgBouncer).');

  // ==================== 4. MOTORES ====================
  await p('Motores de Almacenamiento', 'Heading 1');
  await bp('MariaDB ofrece motores por tabla: InnoDB (transaccional, por defecto), Aria (crash-safe), MyRocks (LSM para escritura masiva), ColumnStore (analítico columnar MPP), Spider (sharding/federación), Connect (datos externos), S3, Sequence, MEMORY y, desde la versión 13.0, integración con DuckDB para analítica.');
  await bp('PostgreSQL mantiene un único motor de tabla (heap) con métodos de acceso a índices conectables (B-tree, Hash, GiST, SP-GiST, GIN, BRIN) y extensiones que cubren los mismos casos: Citus (sharding distribuido), TimescaleDB (series temporales), pgvector (vectores), Citus Columnar (columnar) y DuckDB FDW (analítico).');
  await bp('Diferencia clave. MariaDB elige motor por tabla; PostgreSQL resuelve lo mismo con extensiones, un ecosistema más homogéneo y con comunidad mayor.');

  // ==================== 5. SQL ====================
  await p('Compatibilidad con SQL', 'Heading 1');
  await bp('MariaDB sigue el dialecto MySQL con extensiones propias: RETURNING en INSERT y REPLACE, ON DUPLICATE KEY UPDATE, REPLACE INTO, AUTO_INCREMENT, GROUP_CONCAT, CTEs recursivos y funciones de ventana desde la versión 10.2, modo sql_mode=ORACLE y, en la 12.3, TO_DATE() compatible Oracle, el predicado IS JSON, SET PATH y UPDATE/DELETE desde CTEs.');
  await bp('PostgreSQL presenta una de las mayores adherencias al estándar SQL: WITH RECURSIVE, funciones de ventana, LATERAL, RETURNING, MERGE (desde la 15), FULL JOIN, GROUPING SETS, CUBE y ROLLUP, NULLS FIRST/LAST, tipos JSONB con SQL/JSON Path, y extensiones como DISTINCT ON, arreglos y tipos geométricos.');
  await bp('Diferencia clave. PostgreSQL es más fiel al estándar; MariaDB apunta a compatibilidad con MySQL (y opcionalmente Oracle). Migrar exige reescribir lo específico: backticks por comillas dobles, LIMIT x,y por LIMIT y OFFSET x, AUTO_INCREMENT por GENERATED AS IDENTITY, GROUP_CONCAT por string_agg, y ON DUPLICATE KEY UPDATE por ON CONFLICT DO UPDATE.');

  // ==================== 6. ACID ====================
  await p('Transacciones y Propiedades ACID', 'Heading 1');
  await tableCaption(2, 'Cumplimiento de las Propiedades ACID');
  await insertTableAPA(
    ['Propiedad', 'MariaDB (InnoDB)', 'PostgreSQL'],
    [
      ['Atomicidad', 'Sí (undo/redo logs)', 'Sí (WAL)'],
      ['Consistencia', 'Sí', 'Sí'],
      ['Aislamiento', 'READ UNCOMMITTED, REPEATABLE READ (por defecto), SERIALIZABLE', 'READ COMMITTED (por defecto), REPEATABLE READ, SERIALIZABLE (SSI real)'],
      ['Durabilidad', 'Sí (doublewrite, innodb_flush_log_at_trx_commit)', 'Sí (WAL, synchronous_commit, full_page_writes)'],
      ['SAVEPOINTs', 'Sí', 'Sí'],
      ['DDL transaccional', 'No (commit implícito en DDL)', 'Sí: todo DDL es transaccional'],
    ]
  );
  await bp('MariaDB 12.3 activa por defecto innodb_snapshot_isolation para un REPEATABLE READ correcto. PostgreSQL ofrece SERIALIZABLE con detección de conflictos SSI (Serializable Snapshot Isolation); MariaDB solo lo logra con bloqueo pesimista.');
  await bp('Diferencia clave para migración. El DDL transaccional de PostgreSQL permite migraciones de esquema seguras dentro de una transacción; en MariaDB casi todo DDL es un commit implícito.');

  // ==================== 7. ÍNDICES ====================
  await p('Índices', 'Heading 1');
  await tableCaption(3, 'Tipos de Índices Soportados');
  await insertTableAPA(
    ['Tipo / característica', 'MariaDB', 'PostgreSQL'],
    [
      ['B-tree', 'Sí (por defecto)', 'Sí (por defecto)'],
      ['Hash', 'Solo en MEMORY', 'Sí'],
      ['GiST / SP-GiST / GIN / BRIN', 'No', 'Sí (nativos)'],
      ['Full-text', 'Sí (InnoDB/MyISAM, MATCH AGAINST)', 'Sí (tsvector + GIN)'],
      ['Espaciales', 'Sí (spatial index)', 'Sí (GiST + PostGIS)'],
      ['Parciales (WHERE)', 'No', 'Sí'],
      ['Funcionales', 'Sí', 'Sí (expresión libre)'],
      ['Concurrente', 'Sí (ALGORITHM=INPLACE)', 'Sí (CREATE INDEX CONCURRENTLY)'],
      ['Hipotéticos', 'VIDEX (12.3)', 'Extensión HypoPG'],
      ['Skip scan B-tree', 'No', 'Sí (PostgreSQL 18)'],
      ['Vectoriales', 'Sí (VECTOR + índice, 12.x)', 'Sí (pgvector: HNSW/IVFFlat)'],
    ]
  );
  await bp('PostgreSQL tiene una gama de métodos de acceso mucho mayor (GiST, GIN, BRIN, parciales), imprescindible para JSONB, arreglos, texto y geoespacial avanzado. MariaDB cubre full-text maduro y vector nativo, pero sin índices parciales ni de exclusión.');

  // ==================== 8. VISTAS ====================
  await p('Vistas', 'Heading 1');
  await bp('MariaDB. Vistas estándar (CREATE VIEW, OR REPLACE, ALGORITHM MERGE/TEMPTABLE, WITH CHECK OPTION), actualizables si son simples. No tiene vistas materializadas nativas: se emulan con tablas más eventos programados o ETL.');
  await bp('PostgreSQL. Vistas estándar con WITH CHECK OPTION, security_invoker (15+), actualizables automáticamente y con triggers INSTEAD OF. Ofrece vistas materializadas nativas con REFRESH MATERIALIZED VIEW CONCURRENTLY.');
  await bp('Migración. Las vistas simples se portan casi uno a uno. Las materializadas son una ganancia al migrar hacia PostgreSQL; al revés, deben reemplazarse por tablas con refresco programado.');

  // ==================== 9. PROCEDIMIENTOS ====================
  await p('Procedimientos Almacenados', 'Heading 1');
  await bp('MariaDB. Dialecto SQL/PSM heredado de MySQL: CREATE PROCEDURE y FUNCTION, DECLARE, IF/CASE, WHILE/REPEAT/LOOP, cursores, handlers, SIGNAL/RESIGNAL y GET DIAGNOSTICS. El modo sql_mode=ORACLE (10.3+) emula parte de PL/SQL. Sin paquetes ni sobrecarga de funciones.');
  await bp('PostgreSQL. PL/pgSQL como estándar de facto, más lenguajes instalables (PL/Python, PL/Perl, PL/Tcl, PL/v8, PL/R). CREATE PROCEDURE (11+) con COMMIT/ROLLBACK internos, funciones con valores por defecto, sobrecarga y polimorfismo. Sin paquetes, pero se emulan con esquemas.');
  await bp('Migración. Es la parte que casi siempre exige reescritura manual: la gramática SQL/PSM de MariaDB no compila en PL/pgSQL. pgloader migra esquema y datos, pero no traduce rutinas.');

  // ==================== 10. FUNCIONES Y TRIGGERS ====================
  await p('Funciones y Disparadores', 'Heading 1');
  await bp('Funciones. MariaDB ofrece funciones almacenadas SQL/PSM y UDFs en C (plugin), sin funciones en lenguajes externos ni RETURNS TABLE. PostgreSQL permite funciones en varios lenguajes, RETURNS TABLE, funciones de ventana, agregados personalizados y sobrecarga.');
  await bp('Disparadores. MariaDB soporta BEFORE/AFTER INSERT/UPDATE/DELETE a nivel de fila, varios por tabla y orden con FOLLOWS/PRECEDES (10.2.3+). PostgreSQL extiende a nivel de sentencia, sobre INSERT/UPDATE/DELETE/TRUNCATE, INSTEAD OF en vistas, triggers diferibles (constraint triggers), tablas de transición (REFERENCING NEW TABLE) y event triggers sobre DDL.');
  await bp('Diferencia clave. Un trigger de fila simple de MariaDB se traduce con esfuerzo mínimo, pero el cuerpo pasa a ser una función PL/pgSQL y la sintaxis cambia. Los triggers de sentencia, TRUNCATE, diferibles y de DDL no tienen equivalente en MariaDB.');

  // ==================== 11. INTEGRIDAD ====================
  await p('Restricciones de Integridad', 'Heading 1');
  await tableCaption(4, 'Restricciones de Integridad Soportadas');
  await insertTableAPA(
    ['Restricción', 'MariaDB', 'PostgreSQL'],
    [
      ['PRIMARY KEY / UNIQUE', 'Sí', 'Sí (NULLS NOT DISTINCT desde 15)'],
      ['FOREIGN KEY', 'Sí (solo InnoDB; verificación inmediata)', 'Sí (más MATCH types, DEFERRABLE)'],
      ['CHECK', 'Sí (desde 10.2.1)', 'Sí'],
      ['Dominios (CREATE DOMAIN)', 'No', 'Sí'],
      ['Exclusión (EXCLUDE USING)', 'No', 'Sí (p. ej. rangos no solapados)'],
      ['Validación diferida', 'No', 'Sí (DEFERRABLE INITIALLY DEFERRED)'],
      ['Columnas generadas', 'Sí (VIRTUAL/PERSISTENT)', 'Sí (STORED desde 12; VIRTUAL desde 18)'],
      ['ENUM global', 'No (ENUM por tabla)', 'Sí (CREATE TYPE AS ENUM)'],
    ]
  );
  await bp('PK, FK, UNIQUE, CHECK y NOT NULL se portan directo con re-tipado. Las exclusion constraints, dominios y FKs diferibles de PostgreSQL no tienen equivalente en MariaDB: habría que rediseñarlos con triggers.');

  // ==================== 12. USUARIOS ====================
  await p('Manejo de Usuarios y Permisos', 'Heading 1');
  await bp('MariaDB. Usuarios identificados por usuario@host, con plugins de autenticación (mysql_native_password, ed25519, unix_socket, PAM/LDAP y caching_sha2_password desde 12.3). Privilegios globales, de base, tabla, columna, rutina y proxy; roles desde la versión 10.0.5 con jerarquía; límites por usuario.');
  await bp('PostgreSQL. Roles unificados (un usuario es un rol con LOGIN) con atributos (SUPERUSER, CREATEDB, CREATEROLE, REPLICATION, BYPASSRLS). GRANT por objeto y a nivel de columna, ALTER DEFAULT PRIVILEGES y Row-Level Security (RLS) con políticas por tabla evaluadas por el motor. Autenticación flexible vía pg_hba.conf: SCRAM-SHA-256, certificados, GSSAPI/Kerberos, LDAP, RADIUS, PAM y OAuth 2.0 (versión 18).');
  await bp('Diferencia clave. PostgreSQL tiene seguridad a nivel de fila y columna nativa, además de esquemas como frontera de permisos; en MariaDB la seguridad por fila se simula con vistas o lógica de aplicación. El mapeo usuario@host a rol directo es un cambio conceptual.');

  // ==================== 13. REPLICACIÓN ====================
  await p('Replicación y Respaldo', 'Heading 1');
  await bp('Replicación en MariaDB. Primario/réplicas asíncrona por binlog, semisíncrona, GTID (dominio/servidor/secuencia), multi-source, réplicas en paralelo y Galera Cluster (multi-maestro síncrono incluido desde 10.1). MaxScale actúa como proxy balanceador. En la 12.3 el binlog puede almacenarse gestionado por InnoDB.');
  await bp('Replicación en PostgreSQL. Streaming físico (WAL) asíncrono y síncrono (incluido quorum ANY n), réplicas en cascada, hot standby y replicación lógica nativa (publicaciones/suscripciones desde la 10, filtros de filas en la 15, bidireccional en la 16, desde standbys en la 18), failover slots (17+). No hay multi-maestro nativo: se complementa con Patroni/repmgr o Citus.');
  await bp('Respaldo en MariaDB. mariadb-dump (lógico), mariadb-backup (físico caliente, derivado de Percona XtraBackup), snapshots y PITR por binlog; en Galera, IST/SST evitan backups para nodos nuevos.');
  await bp('Respaldo en PostgreSQL. pg_dump/pg_restore (lógico), pg_basebackup (físico), backup incremental nativo (17), PITR por WAL y herramientas consolidadas: pgBackRest, Barman y WAL-G.');
  await bp('Migración. La topología de replicación no migra directamente (protocolos incompatibles). Estrategias típicas: ventana de solo lectura con dump o CDC continuo con Debezium o pg_chameleon mientras ambas bases corren en paralelo.');

  // ==================== 14. EXTENSIONES ====================
  await p('Extensiones Disponibles', 'Heading 1');
  await bp('MariaDB. Su sistema de extensión son los motores y plugins: ColumnStore, Spider, Connect, S3, OQGRAPH (grafos), Sequence, audit plugin, cracklib, semisync, wsrep/Galera, integración con DuckDB en la 13.0, MaxScale y UDFs en C.');
  await bp('PostgreSQL. Ecosistema muy superior (más de mil quinientos paquetes) vía CREATE EXTENSION: PostGIS (GIS de referencia mundial), pg_stat_statements, pg_trgm, pgcrypto, uuid-ossp, Citus, TimescaleDB, pgvector, pgaudit, pg_partman, pg_repack, hypopg, pg_cron, orafce y FDWs (postgres_fdw, file_fdw, mysql_fdw/mariadb_fdw, oracle_fdw, mongo_fdw, duckdb_fdw) para consultar fuentes externas como tablas locales.');
  await bp('Diferencia clave. PostgreSQL extiende el motor en tiempo de ejecución con un estándar común (CREATE EXTENSION), incluyendo tipos, operadores e índices nuevos. MariaDB depende de motores y plugins con menor comunidad y estandarización.');

  // ==================== 15. RENDIMIENTO ====================
  await p('Rendimiento y Escalabilidad', 'Heading 1');
  await bp('MariaDB. Modelo multihilo con menos overhead por conexión, optimizador maduro para OLTP web, histogramas y optimizer trace. Escalado horizontal con Galera (multi-maestro síncrono) o réplicas asíncronas; sharding con Spider; analítica con ColumnStore (MPP) y escritura masiva con MyRocks (LSM). Thread pool incluido en Unix y cost model mejorado en la serie 12.');
  await bp('PostgreSQL. Escala muy bien verticalmente: parallel query (seq scan, index scan, joins, agregados), JIT LLVM opcional y E/S asíncrona (18) que mejora lecturas secuenciales. MVCC sin undo segments hace de VACUUM/autovacuum una pieza operativa clave. Escalado horizontal real con Citus (sharding con co-ubicación), réplicas físicas para lectura y particionamiento declarativo robusto. Mayor RAM por conexión: PgBouncer es imprescindible con miles de conexiones.');
  await bp('Resumen. En OLTP simple con muchas conexiones ligeras MariaDB suele tener menor latencia base; en consultas complejas, analítica y escenarios con extensiones, PostgreSQL suele superar. Ambos escalan lectura con réplicas; para escritura distribuida, Galera es más simple de desplegar y Citus más completo.');

  // ==================== 16. MIGRACIÓN ====================
  await p('Tabla de Migración: Qué Migra Directo y Qué Requiere Modificaciones', 'Heading 1');
  await bp('La Tabla 5 resume la migración desde MariaDB hacia PostgreSQL y la Tabla 6 el camino inverso. Los veredictos son: directo, ajustes menores, reescritura/rediseño, o sin equivalente en el destino.');
  await tableCaption(5, 'Migración de MariaDB a PostgreSQL');
  await insertTableAPA(
    ['Elemento', 'Veredicto', 'Nota'],
    [
      ['Tablas y tipos básicos (INT, VARCHAR, TEXT, DATE)', 'Ajustes', 'Revisar UNSIGNED, ZEROFILL, TINYINT(1)'],
      ['PK, UNIQUE, FK, CHECK, NOT NULL', 'Ajustes', 'Sintaxis compatible; FK solo si las tablas eran InnoDB'],
      ['AUTO_INCREMENT', 'Ajustes', 'GENERATED AS IDENTITY o SERIAL'],
      ['Índices B-tree simples/compuestos', 'Directo', 'Sintaxis casi idéntica'],
      ['Índices FULLTEXT', 'Reescritura', 'tsvector + GIN; cambiar MATCH AGAINST por @@'],
      ['JSON (LONGTEXT + funciones)', 'Reescritura', 'json/jsonb con operadores y SQL/JSON distintos'],
      ['ENUM / SET', 'Reescritura', 'CREATE TYPE AS ENUM o tablas de dominio'],
      ['Vistas simples', 'Ajustes', 'Portar y revisar funciones (GROUP_CONCAT a string_agg)'],
      ['Procedimientos y funciones almacenadas', 'Reescritura', 'SQL/PSM a PL/pgSQL'],
      ['Triggers de fila', 'Reescritura', 'El cuerpo pasa a función PL/pgSQL'],
      ['ON DUPLICATE KEY UPDATE', 'Ajustes', 'ON CONFLICT DO UPDATE'],
      ['UPDATE multi-tabla (a JOIN b)', 'Reescritura', 'UPDATE FROM'],
      ['Variables de usuario (@var)', 'Reescritura', 'CTEs, subconsultas o funciones'],
      ['Usuarios y roles', 'Ajustes', 'usuario@host a rol; sintaxis distinta'],
      ['LIMIT x,y', 'Ajustes', 'LIMIT n OFFSET x'],
      ['MyISAM/Aria', 'Directo', 'Sin concepto de motor; se pierden particularidades'],
      ['Eventos programados', 'Reescritura', 'pg_cron o cron del sistema'],
      ['Replicación / Galera', 'Rediseño', 'Streaming + Patroni o Citus'],
      ['DDL no transaccional', 'Mejora', 'En PostgreSQL el DDL pasa a ser transaccional'],
      ['Vistas materializadas, RLS, dominios, exclusión', 'Ganancia', 'Características que PostgreSQL agrega'],
    ]
  );
  await tableCaption(6, 'Migración de PostgreSQL a MariaDB');
  await insertTableAPA(
    ['Elemento', 'Veredicto', 'Nota'],
    [
      ['Vistas simples', 'Directo', 'Portan sin cambios relevantes'],
      ['Vistas materializadas', 'Sin equivalente', 'Emular con tabla + evento/ETL'],
      ['DDL transaccional', 'Sin equivalente', 'No existe en MariaDB'],
      ['SERIALIZABLE SSI', 'Sin equivalente', 'Solo bloqueo pesimista'],
      ['Row-Level Security', 'Sin equivalente', 'Emular con vistas + permisos'],
      ['Exclusion constraints / dominios', 'Sin equivalente', 'Triggers + CHECK manual'],
      ['FKs DEFERRABLE', 'Sin equivalente', 'Verificación inmediata; rediseño'],
      ['Procedimientos PL/pgSQL', 'Reescritura', 'A SQL/PSM (o sql_mode=ORACLE parcial)'],
      ['Triggers de sentencia/TRUNCATE/DDL/diferibles', 'Sin equivalente', 'Solo a nivel de fila en MariaDB'],
      ['Índices parciales / GIN / BRIN', 'Sin equivalente', 'Emulación limitada con columnas generadas'],
      ['PostGIS, Citus, TimescaleDB, pgvector', 'Sin equivalente', 'GIS básico nativo; vector propio en 12.x'],
      ['Replicación lógica', 'Sin equivalente', 'Solo binlog estilo MySQL'],
      ['RETURNING, MERGE, LATERAL, FULL JOIN', 'Reescritura', 'CTEs, UNION, subconsultas correlacionadas, CASE'],
      ['Sobrecarga y polimorfismo de funciones', 'Sin equivalente', 'No soportado'],
    ]
  );
  await bp('Resumen cuantitativo. Entre el setenta y el ochenta por ciento del esquema y los datos migra con ajustes mecánicos (tipos, identificadores, AUTO_INCREMENT). Aproximadamente el ochenta por ciento del esfuerzo real se concentra en procedimientos almacenados, triggers avanzados, SQL incrustado en la aplicación y reemplazo de motores o extensiones específicas. Las herramientas clave son pgloader (esquema y datos), Debezium o pg_chameleon (CDC para migración en caliente) y la verificación con EXPLAIN ANALYZE en ambos motores.');

  // ==================== CONCLUSIÓN ====================
  await p('Conclusión', 'Heading 1');
  await bp('MariaDB destaca por la continuidad del ecosistema MySQL, los motores de almacenamiento conectables por tabla (InnoDB, MyRocks, ColumnStore, Spider, DuckDB), la simplicidad operativa y Galera multi-maestro integrado.');
  await bp('PostgreSQL destaca por la mayor adherencia al estándar SQL, el DDL transaccional, el aislamiento SERIALIZABLE real (SSI), las vistas materializadas, la seguridad a nivel de fila y columna, los dominios y exclusion constraints, el ecosistema de extensiones (PostGIS, Citus, TimescaleDB, pgvector, FDWs) y la escalabilidad con procesos aislados.');
  await bp('En términos de migración, el esquema y los datos se portan con esfuerzo bajo o medio mediante pgloader; el coste alto está en la lógica almacenada y en las características específicas de cada motor. Migrar de MariaDB a PostgreSQL es más directo que el camino inverso, porque PostgreSQL es funcionalmente superconjunto de la mayoría de los casos de uso.');

  // ==================== REFERENCIAS (sangría francesa) ====================
  console.log('Referencias...');
  await pageBreak();
  await p('Referencias', 'Heading 1');
  const refs = [
    'MariaDB Corporation. (2026). MariaDB 12.3 changes and improvements. https://mariadb.com/docs/release-notes/community-server/12.3/mariadb-12.3-changes-and-improvements',
    'MariaDB Foundation. (2026). MariaDB Server 12.3 LTS released. https://mariadb.org/mariadb-server-12-3-lts-released/',
    'MariaDB Foundation. (2026). MariaDB 13.0 is now stable. https://mariadb.org/mariadb-13-0-is-now-stable/',
    'PostgreSQL Global Development Group. (2025). PostgreSQL 18.0 release notes. https://www.postgresql.org/docs/release/18.0/',
    'PostgreSQL Global Development Group. (2026). PostgreSQL 19 beta 2 released. https://www.postgresql.org/about/news/postgresql-19-beta-2-released-3350/',
    'PostgreSQL Global Development Group. (2026). PostgreSQL 18 released. https://www.postgresql.org/about/news/postgresql-18-released-3142/',
  ];
  for (const r of refs) {
    await call(client, 'insert_formatted_paragraph', { text: r, style: 'Normal', leftIndent: 36, firstLineIndent: -36, alignment: 'left' });
    await delay(30);
  }

  // Guardar
  console.log('\nGuardando documento...');
  const OUT = 'C:\\Users\\HP\\Downloads\\mcp\\Comparacion_MariaDB_PostgreSQL_APA7.docx';
  await call(client, 'document_save', { path: OUT });
  await delay(600);
  try { await call(client, 'toc_update', {}); await delay(400); } catch {}

  const info = await call(client, 'document_info', {});
  console.log('\n=== DOCUMENTO APA 7 GENERADO ===');
  console.log('Archivo :', OUT);
  console.log('Páginas :', info.pages, '| Palabras:', info.words, '| Tablas:', info.tables);
  console.log('Operaciones MCP:', cc);
  console.log('Word permanece abierto para revisión.');

  await client.close();
}

main().catch(async (e) => {
  console.error('ERROR:', e.message);
  try { await client?.close(); } catch { /* noop */ }
  process.exit(1);
});
