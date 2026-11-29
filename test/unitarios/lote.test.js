import test from 'node:test';
import assert from 'node:assert/strict';

import { herramientas } from '../../src/herramientas/lote.js';

const lote = herramientas.find((h) => h.nombre === 'document_batch');

/** Contexto de prueba: registra los comandos ejecutados. */
function contexto(respuestas = {}) {
  const ejecutados = [];
  const ejecutar = async (comando, argumentos) => {
    ejecutados.push([comando, argumentos]);
    const respuesta = respuestas[comando];
    if (respuesta instanceof Error) throw respuesta;
    return respuesta ?? { hecho: comando };
  };
  return { ejecutados, contexto: { ejecutar, puerto: {} } };
}

test('dryRun planifica sin ejecutar nada', async () => {
  const { ejecutados, contexto: ctx } = contexto();
  const resultado = await lote.ejecutar(
    {
      operations: [
        { command: 'word_launch', args: { visible: false } },
        { command: 'text_insert', args: { text: 'hola' } },
      ],
      dryRun: true,
    },
    ctx
  );

  assert.equal(resultado.dryRun, true);
  assert.equal(resultado.planned, 2);
  assert.deepEqual(resultado.operations[0], {
    index: 0,
    command: 'word_launch',      psCommand: 'launch',
    args: { visible: false },
  });
  assert.equal(ejecutados.length, 0);
});

test('ejecuta las operaciones en orden y resume el resultado', async () => {
  const { ejecutados, contexto: ctx } = contexto();
  const resultado = await lote.ejecutar(
    {
      operations: [
        { command: 'text_insert', args: { text: 'a' } },
        { command: 'text_insert', args: { text: 'b' } },
      ],
    },
    ctx
  );

  assert.equal(resultado.executed, 2);
  assert.equal(resultado.succeeded, 2);
  assert.equal(resultado.failed, 0);
  assert.equal(resultado.atomic, undefined);
  assert.deepEqual(ejecutados.map(([comando]) => comando), ['text_insert', 'text_insert']);
  assert.deepEqual(resultado.results.map((r) => r.ok), [true, true]);
});

test('continua tras un fallo si stopOnError es falso', async () => {
  const { contexto: ctx } = contexto({ tabla: new Error('sin tabla') });
  const resultado = await lote.ejecutar(
    {
      operations: [{ command: 'tabla' }, { command: 'text_insert', args: { text: 'sigo' } }],
      stopOnError: false,
    },
    ctx
  );

  assert.equal(resultado.executed, 2);
  assert.equal(resultado.failed, 1);
  assert.equal(resultado.results[0].error, 'sin tabla');
  assert.equal(resultado.results[1].ok, true);
});

test('se detiene en el primer fallo si stopOnError es verdadero', async () => {
  const { contexto: ctx } = contexto({ tabla: new Error('sin tabla') });
  const resultado = await lote.ejecutar(
    {
      operations: [{ command: 'tabla' }, { command: 'text_insert', args: { text: 'no' } }],
      stopOnError: true,
    },
    ctx
  );

  assert.equal(resultado.executed, 1);
  assert.equal(resultado.failed, 1);
});

test('atomic abre y cierra el registro de deshacer', async () => {
  const { ejecutados, contexto: ctx } = contexto();
  const resultado = await lote.ejecutar(
    { operations: [{ command: 'text_insert', args: { text: 'x' } }], atomic: true },
    ctx
  );

  assert.equal(resultado.atomic, true);
  assert.equal(resultado.atomicUndoAvailable, true);
  assert.deepEqual(ejecutados.map(([comando]) => comando), [
    'undo_record_start',
    'text_insert',
    'undo_record_end',
  ]);
});

test('si no se puede abrir el registro atomico sigue ejecutando y lo informa', async () => {
  const { contexto: ctx } = contexto({ undo_record_start: new Error('sin registro') });
  const resultado = await lote.ejecutar(
    { operations: [{ command: 'text_insert', args: { text: 'x' } }], atomic: true },
    ctx
  );

  assert.equal(resultado.atomicUndoAvailable, false);
  assert.equal(resultado.succeeded, 1);
});

test('el registro atomico se cierra aunque una operacion falle', async () => {
  const { ejecutados, contexto: ctx } = contexto({ tabla: new Error('sin tabla') });
  await lote.ejecutar(
    { operations: [{ command: 'tabla' }], atomic: true, stopOnError: true },
    ctx
  );

  assert.equal(ejecutados.at(-1)[0], 'undo_record_end');
});

test('un valor lanzado que no es Error se describe como texto', async () => {
  const ctx = {
    ejecutar: async (comando) => {
      // Lanza una cadena, no un Error: el caso de uso debe poder describirla igual.
      if (comando === 'tabla') throw 'fallo raro';
      return {};
    },
    puerto: {},
  };

  const resultado = await lote.ejecutar(
    { operations: [{ command: 'tabla' }, { command: 'text_insert' }] },
    ctx
  );

  assert.equal(resultado.failed, 1);
  assert.equal(resultado.results[0].error, 'fallo raro');
  assert.equal(resultado.results[1].ok, true);
});
