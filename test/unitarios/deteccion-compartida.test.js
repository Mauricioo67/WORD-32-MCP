import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, writeFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { detectarWord, cargarDeteccion } from '../../src/infraestructura/resolvedor-powershell.js';

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const RUTA_CONFIG = path.join(raiz, 'config', 'deteccion-word.json');
const RUTA_POWERSHELL = path.join(raiz, 'powershell');

test('config/deteccion-word.json tiene el formato que esperan los dos lenguajes', () => {
  const cfg = JSON.parse(readFileSync(RUTA_CONFIG, 'utf8'));

  assert.match(cfg.clsid, /^\{[0-9A-Fa-f-]+\}$/, 'el CLSID va entre llaves');
  assert.ok(Array.isArray(cfg.rutasWord), 'rutasWord es una lista');
  assert.ok(cfg.rutasWord.length >= 1, 'la lista no esta vacia');
  for (const ruta of cfg.rutasWord) {
    assert.ok(path.isAbsolute(ruta), `ruta relativa: ${ruta}`);
    assert.match(ruta, /WINWORD\.EXE$/i, `no apunta a WINWORD.EXE: ${ruta}`);
  }
});

test('el resolvedor encuentra Word siguiendo las rutas del archivo compartido', () => {
  const cfg = JSON.parse(readFileSync(RUTA_CONFIG, 'utf8'));
  // Solo existe la segunda ruta del archivo: las del registro no pasan el filtro,
  // asi que la unica forma de encontrarla es estar en config/deteccion-word.json.
  const objetivo = cfg.rutasWord[1];
  const detectado = detectarWord({
    existe: (ruta) => ruta.toLowerCase() === objetivo.toLowerCase(),
    leerBits: () => 32,
  });

  assert.equal(detectado.encontrado, true);
  assert.equal(detectado.ruta, objetivo);
  assert.equal(detectado.bits, 32);
});

test('ningun .ps1 vuelve a codificar rutas de Word (la fuente unica es el JSON)', () => {
  const archivos = readdirSync(RUTA_POWERSHELL, { recursive: true, encoding: 'utf8' })
    .filter((nombre) => nombre.endsWith('.ps1'));

  assert.ok(archivos.length > 0, 'hay modulos de PowerShell');

  const duplicados = [];
  for (const nombre of archivos) {
    const texto = readFileSync(path.join(RUTA_POWERSHELL, nombre), 'utf8');
    if (/'[^']*Program Files[^']*WINWORD\.EXE'/i.test(texto)) duplicados.push(nombre);
  }

  assert.deepEqual(duplicados, [], `rutas de Word codificadas en: ${duplicados.join(', ')}`);
});

test('cargarDeteccion explica el problema si el archivo falta o esta mal', () => {
  const inexistente = path.join(raiz, 'config', 'no-existe.json');
  assert.throws(
    () => cargarDeteccion(inexistente),
    (error) => {
      assert.match(error.message, /No se pudo leer/);
      assert.match(error.message, /no-existe\.json/);
      assert.ok(error.cause, 'conserva el error original como cause');
      return true;
    }
  );

  const temporal = path.join(raiz, 'tmp', 'deteccion-invalida.json');
  writeFileSync(temporal, '{ "clsid": "solo" }', 'utf8');
  try {
    assert.throws(
      () => cargarDeteccion(temporal),
      /no tiene el formato esperado/,
      'un JSON sin rutasWord no pasa en silencio'
    );
  } finally {
    rmSync(temporal, { force: true });
  }
});