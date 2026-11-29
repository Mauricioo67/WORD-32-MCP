import test from 'node:test';
import assert from 'node:assert/strict';

import { RegistroHerramientas } from '../../src/aplicacion/registro-herramientas.js';

const valida = (extra = {}) => ({
  nombre: 'document_create',
  descripcion: 'Crea un documento.',
  esquema: {},
  comando: 'document_create',
  ...extra,
});

test('registra una definicion valida y permite recuperarla', () => {
  const registro = new RegistroHerramientas().definir(valida());
  assert.equal(registro.tamano, 1);
  assert.equal(registro.obtener('document_create').nombre, 'document_create');
});

test('definir devuelve el propio registro para encadenar', () => {
  const registro = new RegistroHerramientas();
  assert.equal(registro.definir(valida()), registro);
});

test('definirTodas registra una lista completa', () => {
  const registro = new RegistroHerramientas().definirTodas([
    valida(),
    valida({ nombre: 'document_open', comando: 'document_open' }),
  ]);
  assert.deepEqual(registro.listar().map((d) => d.nombre), ['document_create', 'document_open']);
});

test('rechaza nombres que no son snake_case', () => {
  for (const nombre of ['Document_Create', 'document-create', '1documento', '']) {
    assert.throws(() => new RegistroHerramientas().definir(valida({ nombre })), /Nombre de herramienta invalido/);
  }
});

test('rechaza una definicion que no es un objeto', () => {
  const registro = new RegistroHerramientas();
  for (const invalida of [null, undefined, 'texto', 42, true]) {
    assert.throws(
      () => registro.definir(invalida),
      /La definicion debe ser un objeto/,
      `debio rechazar ${JSON.stringify(invalida)}`
    );
  }
  assert.equal(registro.tamano, 0);
});

test('rechaza herramientas duplicadas', () => {
  const registro = new RegistroHerramientas().definir(valida());
  assert.throws(() => registro.definir(valida()), /Herramienta duplicada/);
});

test('exige descripcion no vacia', () => {
  assert.throws(() => new RegistroHerramientas().definir(valida({ descripcion: '   ' })), /necesita una descripcion/);
  assert.throws(() => new RegistroHerramientas().definir(valida({ descripcion: undefined })), /necesita una descripcion/);
});

test('exige esquema de tipo objeto', () => {
  for (const esquema of [null, [], 'texto', 42]) {
    assert.throws(() => new RegistroHerramientas().definir(valida({ esquema })), /esquema de objeto/);
  }
});

test('exige exactamente una via: comando o ejecutar', () => {
  assert.throws(
    () => new RegistroHerramientas().definir(valida({ comando: undefined })),
    /exactamente una via/
  );
  assert.throws(
    () => new RegistroHerramientas().definir(valida({ ejecutar: () => {} })),
    /exactamente una via/
  );
});

test('acepta una definicion con logica propia y sin comando', () => {
  const registro = new RegistroHerramientas().definir(
    valida({ nombre: 'word_health', comando: undefined, ejecutar: () => ({}) })
  );
  assert.equal(typeof registro.obtener('word_health').ejecutar, 'function');
});

test('definirTodas falla si recibe algo que no es lista', () => {
  assert.throws(() => new RegistroHerramientas().definirTodas({}), /lista de definiciones/);
});

test('obtener devuelve undefined si la herramienta no existe', () => {
  assert.equal(new RegistroHerramientas().obtener('no_existe'), undefined);
});
