import test from 'node:test';
import assert from 'node:assert/strict';

import { RegistroHerramientas } from '../../src/aplicacion/registro-herramientas.js';
import { todasLasHerramientas, MODULOS } from '../../src/herramientas/indice.js';
import { comandoPowerShell } from '../../src/dominio/catalogo-comandos.js';

const POR_NOMBRE = new Map(todasLasHerramientas.map((h) => [h.nombre, h]));

function herramienta(nombre) {
  const herramienta = POR_NOMBRE.get(nombre);
  if (!herramienta) throw new Error(`herramienta desconocida: ${nombre}`);
  return herramienta;
}

test('todas las definiciones pasan la validacion del registro', () => {
  const registro = new RegistroHerramientas().definirTodas(todasLasHerramientas);
  assert.equal(registro.tamano, todasLasHerramientas.length);
});

test('no hay nombres duplicados entre modulos', () => {
  const nombres = todasLasHerramientas.map((h) => h.nombre);
  assert.equal(new Set(nombres).size, nombres.length);
});

test('los nombres publicos son snake_case', () => {
  for (const { nombre } of todasLasHerramientas) {
    assert.match(nombre, /^[a-z][a-z0-9_]*$/, `nombre invalido: ${nombre}`);
  }
});

test('cada herramienta tiene descripcion util', () => {
  for (const { nombre, descripcion } of todasLasHerramientas) {
    assert.equal(typeof descripcion, 'string', nombre);
    assert.ok(descripcion.trim().length >= 10, `descripcion demasiado corta en ${nombre}`);
  }
});

test('cada herramienta tiene esquema de objeto', () => {
  for (const { nombre, esquema } of todasLasHerramientas) {
    assert.equal(typeof esquema, 'object', nombre);
    assert.ok(!Array.isArray(esquema), nombre);
  }
});

test('toda herramienta declara comando o ejecutar, nunca ambos', () => {
  for (const { nombre, comando, ejecutar } of todasLasHerramientas) {
    const vias = [typeof comando === 'string', typeof ejecutar === 'function'].filter(Boolean);
    assert.equal(vias.length, 1, `${nombre} debe declarar exactamente una via`);
  }
});

test('el catalogo principal de herramientas se mantiene completo', () => {
  // El numero forma parte del contrato con los agentes: si baja, se perdio una
  // herramienta en un refactor; si sube, hay que actualizar la documentacion.
  assert.equal(todasLasHerramientas.length, 129);
});

test('los modulos del indice no quedan vacios', () => {
  for (const [nombre, lista] of Object.entries(MODULOS)) {
    assert.ok(lista.length > 0, `el modulo ${nombre} esta vacio`);
  }
});

test('los comandos con nombre distinto declaran el comando correcto', () => {
  assert.equal(herramienta('word_launch').comando, 'launch');
  assert.equal(comandoPowerShell('word_launch'), 'launch');
});

test('word_quit existe en el catalogo de comandos y herramientas', () => {
  assert.equal(herramienta('word_quit').comando, 'quit');
  assert.equal(comandoPowerShell('word_quit'), 'quit');
  assert.ok(POR_NOMBRE.has('word_quit'), 'word_quit debe estar en todasLasHerramientas');
});

test('word_quit publica las claves de cierre seguro', () => {
  const esquema = herramienta('word_quit').esquema;
  for (const clave of ['save', 'forzar']) {
    assert.ok(clave in esquema, `falta la clave ${clave} en el esquema de word_quit`);
  }
  // La descripcion avisa de la semantica de descarte para que el agente sepa
  // que hay que decidir antes de cerrar con cambios sin guardar.
  assert.match(herramienta('word_quit').descripcion, /forzar=true/);
});

test('las herramientas academicas y de lote existen', () => {
  const nombres = new Set(todasLasHerramientas.map((h) => h.nombre));
  for (const esperada of ['citation_insert', 'bibliography_insert', 'footnote_insert', 'document_batch', 'diagnose', 'word_health']) {
    assert.ok(nombres.has(esperada), `falta ${esperada}`);
  }
});

test('diagnose es declarativo y word_health tiene logica propia', () => {
  assert.equal(herramienta('diagnose').comando, 'diagnose');
  assert.equal(typeof herramienta('diagnose').ejecutar, 'undefined');
  // word_health no es un comando de PowerShell: responde con el estado del puente.
  assert.equal(typeof herramienta('word_health').ejecutar, 'function');
  assert.equal(herramienta('word_health').comando, undefined);
});

test('word_health informa el estado del puente y el directorio de trabajo', async () => {
  const resultado = await herramienta('word_health').ejecutar({}, {
    puerto: { estado: () => ({ activo: true, pid: 42 }) },
  });
  assert.equal(resultado.activo, true);
  assert.equal(resultado.pid, 42);
  assert.equal(resultado.directorioTrabajo, process.cwd());
});
