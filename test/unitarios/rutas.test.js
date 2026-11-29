import test from 'node:test';
import assert from 'node:assert/strict';

import { resolverRuta } from '../../src/dominio/rutas.js';

test('resuelve una ruta relativa contra la base dada', () => {
  assert.equal(
    resolverRuta('informes/informe.docx', 'C:\\agente\\proyecto'),
    'C:\\agente\\proyecto\\informes\\informe.docx'
  );
});

test('una ruta absoluta se devuelve normalizada', () => {
  assert.equal(resolverRuta('D:\\otro\\doc.docx', 'C:\\agente'), 'D:\\otro\\doc.docx');
});

test('recorta los espacios sobrantes de la ruta', () => {
  assert.equal(resolverRuta('  doc.docx  ', 'C:\\agente'), 'C:\\agente\\doc.docx');
});

test('cadenas vacias o no-string se devuelven tal cual', () => {
  assert.equal(resolverRuta('', 'C:\\agente'), '');
  assert.equal(resolverRuta('   ', 'C:\\agente'), '   ');
  assert.equal(resolverRuta(undefined, 'C:\\agente'), undefined);
  assert.equal(resolverRuta(null, 'C:\\agente'), null);
});