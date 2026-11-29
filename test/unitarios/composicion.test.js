import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';

import { construirServidor } from '../../src/infraestructura/composicion.js';
import { crearServidorMcp } from '../../src/infraestructura/adaptador-mcp.js';
import { RegistroHerramientas } from '../../src/aplicacion/registro-herramientas.js';
import { todasLasHerramientas } from '../../src/herramientas/indice.js';

test('la composicion arma registro, puerto y caso de uso', () => {
  const puertoFalso = {
    ejecutar: async () => ({}),
    estado: () => ({ activo: false }),
    diagnostico: async () => ({ arquitectura: {}, puente: {}, com: null, errorCom: null }),
    cerrar: async () => {},
  };

  const registroFalso = new RegistroHerramientas();
  const herramientasFalsas = [
    {
      nombre: 'word_health',
      descripcion: 'Salud del servidor',
      esquema: {},
      comando: 'word_health',
    },
    {
      nombre: 'word_launch',
      descripcion: 'Abre Word',
      esquema: {},
      comando: 'word_launch',
    },
    {
      nombre: 'document_open',
      descripcion: 'Abre un documento',
      esquema: {},
      comando: 'document_open',
    },
  ];
  registroFalso.definirTodas(herramientasFalsas);

  const { servidor, registro, puerto, ejecutarHerramienta } = construirServidor({
    puerto: puertoFalso,
    registro: registroFalso,
  });

  assert.equal(registro.tamano, herramientasFalsas.length);
  assert.equal(puerto, puertoFalso);
  assert.equal(typeof ejecutarHerramienta, 'function');
  assert.equal(typeof servidor.connect, 'function');
  assert.equal(
    registro.obtener('word_health').comando,
    'word_health',
    'word_health debe ser comando declarativo en el registro'
  );
});



test('la composicion delega en el puerto inyectado', async () => {
  const llamadas = [];
  const puertoFalso = {
    ejecutar: async (comando, argumentos) => {
      llamadas.push([comando, argumentos]);
      return { ok: true };
    },
    estado: () => ({ activo: false }),
    diagnostico: async () => ({ arquitectura: {}, puente: {}, com: null, errorCom: null }),
    cerrar: async () => {},
  };

  const registroFalso = new RegistroHerramientas().definir({
    nombre: 'document_open',
    descripcion: 'Abre un documento.',
    esquema: {},
    comando: 'document_open',
  });

  const { ejecutarHerramienta } = construirServidor({ puerto: puertoFalso, registro: registroFalso });

  assert.deepEqual(await ejecutarHerramienta('document_open', { path: 'x.docx' }), { ok: true });
  // La ruta relativa se resuelve contra el directorio donde arranco el servidor.
  assert.deepEqual(llamadas, [['document_open', { path: path.resolve('x.docx') }]]);
});

test('la composicion por defecto (sin inyectar nada) registra todo el catalogo', () => {
  // Es el camino de produccion: si un modulo exporta algo distinto de una
  // lista, el servidor ni siquiera arranca. No abre Word: el puente solo
  // se lanza en la primera llamada.
  const { registro, puerto } = construirServidor();
  assert.equal(registro.tamano, todasLasHerramientas.length);
  assert.equal(typeof puerto.ejecutar, 'function');
  assert.equal(typeof registro.obtener('word_launch').comando, 'string');
});

test('crearServidorMcp devuelve un servidor MCP listo para conectar', () => {
  const registro = new RegistroHerramientas().definir({
    nombre: 'ping_falso',
    descripcion: 'Herramienta de prueba que no hace nada.',
    esquema: {},
    comando: 'ping',
  });

  function ejecutarHerramientaFalsa() {
    return Promise.resolve({ pong: true });
  }

  const servidor = crearServidorMcp({
    registro,
    ejecutarHerramienta: ejecutarHerramientaFalsa,
    identidad: { nombre: 'prueba', version: '0.0.0', instrucciones: 'prueba' },
  });

  assert.equal(typeof servidor.connect, 'function');
  assert.equal(typeof servidor.registerTool, 'function');
});
