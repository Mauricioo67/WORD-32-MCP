import test from 'node:test';
import assert from 'node:assert/strict';

import { RegistroHerramientas } from '../../src/aplicacion/registro-herramientas.js';
import { crearEjecutarHerramienta } from '../../src/aplicacion/ejecutar-herramienta.js';
import { publicarHerramientas } from '../../src/infraestructura/adaptador-mcp.js';

/** Registro de prueba con una herramienta de reenvio y otra con logica. */
function preparar({ comando = async () => ({ ok: true }), base } = {}) {
  const registro = new RegistroHerramientas()
    .definir({
      nombre: 'document_open',
      descripcion: 'Abre un documento.',
      esquema: {},
      comando: 'document_open',
    })
    .definir({
      nombre: 'word_health',
      descripcion: 'Estado del puente.',
      esquema: {},
      ejecutar: async (argumentos) => ({ recibido: argumentos, estado: puerto.estado() }),
    });

  const puerto = { estado: () => ({ activo: false }), ejecutar: comando };
  const ejecutarHerramienta = crearEjecutarHerramienta({ registro, ejecutar: comando, puerto, base });
  return { registro, ejecutarHerramienta, puerto };
}

test('una herramienta de reenvio llama al comando con sus argumentos', async () => {
  const llamadas = [];
  const { ejecutarHerramienta } = preparar({
    comando: async (comando, argumentos) => {
      llamadas.push([comando, argumentos]);
      return { abierto: true };
    },
  });

  const resultado = await ejecutarHerramienta('document_open', { path: 'C:\\doc.docx' });
  assert.deepEqual(resultado, { abierto: true });
  assert.deepEqual(llamadas, [['document_open', { path: 'C:\\doc.docx' }]]);
});

test('una herramienta con logica propia recibe argumentos y contexto', async () => {
  const { ejecutarHerramienta } = preparar();
  const resultado = await ejecutarHerramienta('word_health', { detalle: true });
  assert.deepEqual(resultado, { recibido: { detalle: true }, estado: { activo: false } });
});

test('normaliza argumentos ausentes o invalidos a objeto vacio', async () => {
  const { ejecutarHerramienta } = preparar();
  assert.deepEqual(await ejecutarHerramienta('word_health'), { recibido: {}, estado: { activo: false } });
  assert.deepEqual(await ejecutarHerramienta('word_health', null), { recibido: {}, estado: { activo: false } });
  assert.deepEqual(await ejecutarHerramienta('word_health', 'texto'), { recibido: {}, estado: { activo: false } });
});

test('una ruta relativa se resuelve contra el directorio del servidor', async () => {
  const llamadas = [];
  const { ejecutarHerramienta } = preparar({
    base: 'C:\\agente\\proyecto',
    comando: async (comando, argumentos) => {
      llamadas.push([comando, argumentos]);
      return { abierto: true };
    },
  });

  await ejecutarHerramienta('document_open', { path: 'informes\\informe.docx' });
  assert.equal(llamadas[0][1].path, 'C:\\agente\\proyecto\\informes\\informe.docx');
});

test('una ruta absoluta llega al puerto sin cambios', async () => {
  const llamadas = [];
  const { ejecutarHerramienta } = preparar({
    base: 'C:\\agente\\proyecto',
    comando: async (comando, argumentos) => {
      llamadas.push([comando, argumentos]);
      return { abierto: true };
    },
  });

  await ejecutarHerramienta('document_open', { path: 'D:\\otro\\doc.docx' });
  assert.equal(llamadas[0][1].path, 'D:\\otro\\doc.docx');
});

test('las rutas relativas tambien se resuelven dentro de un lote', async () => {
  const llamadas = [];

  const registro = new RegistroHerramientas().definir({
    nombre: 'document_batch',
    descripcion: 'Lote de prueba.',
    esquema: {},
    ejecutar: async (argumentos, contexto) => {
      for (const operacion of argumentos.operations) {
        await contexto.ejecutar(operacion.command, operacion.args || {});
      }
      return { hecho: true };
    },
  });
  const ejecutarLote = crearEjecutarHerramienta({
    registro,
    ejecutar: async (comando, argumentos) => {
      llamadas.push([comando, argumentos]);
      return {};
    },
    puerto: {},
    base: 'C:\\agente\\proyecto',
  });

  await ejecutarLote('document_batch', {
    operations: [{ command: 'document_open', args: { path: 'doc.docx' } }],
  });
  assert.equal(llamadas[0][1].path, 'C:\\agente\\proyecto\\doc.docx');
});

test('un timeoutMs valido llega al puerto sin cambios', async () => {
  const llamadas = [];
  const { ejecutarHerramienta } = preparar({
    comando: async (comando, argumentos) => {
      llamadas.push([comando, argumentos]);
      return { abierto: true };
    },
  });

  await ejecutarHerramienta('document_open', { timeoutMs: 300000 });
  assert.equal(llamadas[0][1].timeoutMs, 300000);
});

test('un timeoutMs fuera de rango se rechaza en estricto, sin ignorarse', async () => {
  const llamadas = [];
  const { ejecutarHerramienta } = preparar({
    comando: async (comando, argumentos) => {
      llamadas.push([comando, argumentos]);
      return { abierto: true };
    },
  });

  for (const tiempo of [500, 0, -1, 900001, '300000', 300.5]) {
    await assert.rejects(
      () => ejecutarHerramienta('document_open', { timeoutMs: tiempo }),
      /Input validation error: timeoutMs debe ser un entero entre 1000 y 900000/
    );
  }
  assert.equal(llamadas.length, 0, 'el comando no debe enviarse con un timeout invalido');

  const limites = await Promise.all([
    ejecutarHerramienta('document_open', { timeoutMs: 1000 }),
    ejecutarHerramienta('document_open', { timeoutMs: 900000 }),
  ]);
  assert.deepEqual(limites, [{ abierto: true }, { abierto: true }]);
});

test('una herramienta con logica propia decide sin timeoutMs del caso de uso', async () => {
  const { ejecutarHerramienta } = preparar();
  const resultado = await ejecutarHerramienta('word_health', { timeoutMs: 5000 });
  assert.deepEqual(resultado, { recibido: { timeoutMs: 5000 }, estado: { activo: false } });
});

test('una herramienta desconocida produce un error de programacion', async () => {
  const { ejecutarHerramienta } = preparar();
  await assert.rejects(() => ejecutarHerramienta('no_existe'), /Herramienta desconocida: no_existe/);
});

test('el adaptador MCP publica todas las herramientas del registro', () => {
  const publicadas = [];
  const servidorFalso = {
    registerTool: (nombre, config, manejador) => {
      publicadas.push({ nombre, ...config, manejador });
    },
  };
  const { registro, ejecutarHerramienta } = preparar();
  publicarHerramientas(servidorFalso, registro, ejecutarHerramienta);

  assert.equal(publicadas.length, registro.tamano);
  assert.deepEqual(publicadas.map((p) => p.nombre), ['document_open', 'word_health']);
});

test('el manejador publicado devuelve contenido de texto en exito', async () => {
  const publicadas = [];
  const servidorFalso = {
    registerTool: (nombre, _config, manejador) => publicadas.push({ nombre, manejador }),
  };
  const { registro, ejecutarHerramienta } = preparar({ comando: async () => ({ abierto: true }) });
  publicarHerramientas(servidorFalso, registro, ejecutarHerramienta);

  const respuesta = await publicadas[0].manejador({ path: 'x.docx' });
  assert.deepEqual(JSON.parse(respuesta.content[0].text), { abierto: true });
  assert.equal(respuesta.isError, undefined);
});

test('el manejador publicado convierte un fallo en respuesta de error', async () => {
  const publicadas = [];
  const servidorFalso = {
    registerTool: (nombre, _config, manejador) => publicadas.push({ nombre, manejador }),
  };
  const { registro, ejecutarHerramienta } = preparar({
    comando: async () => { throw new Error('Word cerrado'); },
  });
  publicarHerramientas(servidorFalso, registro, ejecutarHerramienta);

  const respuesta = await publicadas[0].manejador({ path: 'x.docx' });
  assert.equal(respuesta.isError, true);
  assert.match(respuesta.content[0].text, /Word cerrado/);
});
