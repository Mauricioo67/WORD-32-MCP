// Prueba del directorio de invocacion: el servidor se arranca "desde" una
// carpeta de agente y todos los archivos relativos deben caer ahi.
//
// La prueba NO cierra Word (word_quit descartaria documentos del usuario):
// cierra solo los documentos que ella misma creo y termina dejando el
// proceso de PowerShell morir por la ruptura de stdin.
import fs from 'node:fs';
import path from 'node:path';

import { construirServidor } from '../src/infraestructura/composicion.js';

const TMP = path.resolve('tmp');
const CARPETA_AGENTE = path.join(TMP, 'carpeta-agente');

fs.rmSync(CARPETA_AGENTE, { recursive: true, force: true });
fs.mkdirSync(CARPETA_AGENTE, { recursive: true });

// El agente "invoca" al servidor desde su propia carpeta.
process.chdir(CARPETA_AGENTE);

const { ejecutarHerramienta } = construirServidor();

const registro = [];
async function paso(nombre, args) {
  const t0 = Date.now();
  try {
    const resultado = await ejecutarHerramienta(nombre, args);
    registro.push({ nombre, args, ok: true, ms: Date.now() - t0 });
    return resultado;
  } catch (error) {
    registro.push({ nombre, args, ok: false, ms: Date.now() - t0, error: error.message });
    throw error;
  }
}

async function main() {
  const salud = await paso('word_health', {});
  console.log('word_health:', JSON.stringify(salud));

  await paso('word_launch', {});
  const ventana = await paso('window_state', {});
  console.log('window_state:', JSON.stringify(ventana));

  // 1) Sin ruta: debe crear Documento1.docx en la carpeta del agente.
  const creado = await paso('document_create', {});
  console.log('creado:', JSON.stringify(creado));

  // 2) Con ruta relativa anidada: debe crear la carpeta y el archivo ahi.
  const enSub = await paso('document_create', { path: 'salidas/informe' });
  console.log('creado en subcarpeta:', JSON.stringify(enSub));

  // 3) Guardar una copia con ruta relativa desde el documento activo.
  await paso('document_set_text', { text: 'Prueba de directorio de invocacion.' });
  const guardado = await paso('document_save', { path: 'copia.docx' });
  console.log('guardado:', JSON.stringify(guardado));

  // 4) Abrir con ruta relativa.
  const abierto = await paso('document_open', { path: 'copia.docx' });
  console.log('abierto:', JSON.stringify(abierto));

  // 5) Cerrar SOLO los documentos creados por esta prueba.
  for (let intento = 0; intento < 6; intento++) {
    const abiertos = (await paso('document_list', {})) || [];
    const nuestros = abiertos.filter(
      (d) => d.path && d.path.startsWith(CARPETA_AGENTE + path.sep)
    );
    if (nuestros.length === 0) break;
    await paso('document_activate', { name: nuestros[0].name });
    await paso('document_close', { save: false });
  }

  const esperados = [
    'Documento1.docx',
    path.join('salidas', 'informe.docx'),
    'copia.docx',
  ];
  const comprobaciones = esperados.map((rel) => ({
    relativo: rel,
    existe: fs.existsSync(path.join(CARPETA_AGENTE, rel)),
    absoluto: path.join(CARPETA_AGENTE, rel),
  }));

  const informe = {
    carpetaAgente: CARPETA_AGENTE,
    cwdDelProceso: process.cwd(),
    pasos: registro,
    comprobaciones,
    todoCorrecto: comprobaciones.every((c) => c.existe) && registro.every((p) => p.ok),
  };
  fs.writeFileSync(path.join(TMP, 'prueba-cwd.resultado.json'), JSON.stringify(informe, null, 2));
  console.log(JSON.stringify({ comprobaciones, todoCorrecto: informe.todoCorrecto }, null, 2));
  process.exit(informe.todoCorrecto ? 0 : 1);
}

main().catch(async (error) => {
  console.error('FALLO:', error.message);
  console.error(JSON.stringify(registro, null, 2));
  process.exit(1);
});