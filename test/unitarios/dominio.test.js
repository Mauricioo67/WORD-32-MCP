import test from 'node:test';
import assert from 'node:assert/strict';

import { COMANDOS_CON_NOMBRE_DISTINTO, comandoPowerShell } from '../../src/dominio/catalogo-comandos.js';
import { respuestaDeError, respuestaExitosa } from '../../src/dominio/resultado.js';
import { ErrorArquitectura, ErrorWordMCP, ErrorWord } from '../../src/dominio/errores.js';

test('traduce los comandos de ciclo de vida', () => {
  assert.equal(comandoPowerShell('word_launch'), 'launch');
  assert.equal(comandoPowerShell('word_quit'), 'quit');
});

test('deja igual los comandos que coinciden', () => {
  assert.equal(comandoPowerShell('document_open'), 'document_open');
  assert.equal(comandoPowerShell('table_insert'), 'table_insert');
});

test('el catalogo es inmutable', () => {
  assert.throws(() => {
    COMANDOS_CON_NOMBRE_DISTINTO.word_launch = 'otro';
  }, TypeError);
});

test('respuestaExitosa serializa los datos como JSON legible', () => {
  const respuesta = respuestaExitosa({ paginas: 2 });
  assert.equal(respuesta.content[0].type, 'text');
  assert.deepEqual(JSON.parse(respuesta.content[0].text), { paginas: 2 });
});

test('respuestaDeError conserva el codigo del dominio', () => {
  const respuesta = respuestaDeError(new ErrorArquitectura('sin PowerShell de 32 bits'));
  assert.equal(respuesta.isError, true);
  assert.match(respuesta.content[0].text, /^Error \[ARQUITECTURA\]: sin PowerShell/);
});

test('respuestaDeError funciona con errores sin codigo y con valores sueltos', () => {
  assert.equal(respuestaDeError(new Error('fallo')).content[0].text, 'Error: fallo');
  assert.equal(respuestaDeError('texto').content[0].text, 'Error: texto');
});

test('los errores del dominio llevan nombre y codigo propios', () => {
  const error = new ErrorWord('Word no responde');
  assert.equal(error.name, 'ErrorWord');
  assert.equal(error.codigo, 'WORD');
  assert.ok(error instanceof ErrorWordMCP);

  const conCausa = new ErrorWordMCP('con causa', { causa: new Error('raiz') });
  assert.equal(conCausa.cause.message, 'raiz');
  assert.equal(conCausa.codigo, 'ERROR');
});
