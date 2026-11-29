import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';

import { PuentePowershell } from '../../src/infraestructura/puente-powershell.js';
import { ErrorArquitectura, ErrorPuente, ErrorTiempo, ErrorWord } from '../../src/dominio/errores.js';

// PID deliberadamente fuera del rango que Windows asigna a procesos reales:
// el puente usa taskkill contra el pid del doble y no debe tocar procesos vivos.
let pidSiguiente = 0x10000000;

/**
 * Doble de prueba de ChildProcess: registra lo que se escribe por stdin y
 * permite responder como lo haria el servidor PowerShell.
 */
class ProcesoFalso extends EventEmitter {
  constructor({ alEscribir, pid } = {}) {
    super();
    this.pid = pid === undefined ? pidSiguiente++ : pid;
    this.killed = false;
    this.escrito = [];
    this.alEscribir = alEscribir;
    // Conmutadores que las pruebas activan para simular fallos del transporte.
    this.fallarEscrituras = false;
    this.guardarDevolucion = false;
    this.devolucionPendiente = null;

    const flujo = () => {
      const emisor = new EventEmitter();
      emisor.setEncoding = () => emisor;
      return emisor;
    };
    this.stdout = flujo();
    this.stderr = flujo();
    this.stdin = Object.assign(new EventEmitter(), {
      writable: true,
      write: (texto, devolucion) => {
        this.escrito.push(texto);
        if (this.guardarDevolucion) {
          this.devolucionPendiente = devolucion;
          return false;
        }
        if (this.fallarEscrituras) {
          devolucion?.(new Error('EPIPE'));
          return false;
        }
        const peticion = JSON.parse(texto);
        this.alEscribir?.(peticion, this);
        devolucion?.(null);
        return true;
      },
      end: () => { this.stdin.writable = false; },
    });
  }

  responder(mensaje) {
    this.stdout.emit('data', `${JSON.stringify(mensaje)}\n`);
  }

  responderCrudo(texto) {
    this.stdout.emit('data', texto);
  }

  kill(senal) {
    if (this.killed) return true;
    this.killed = true;
    this.emit('exit', null, senal || 'SIGTERM');
    return true;
  }
}

const RESOLUCION = {
  ejecutable: 'C:\\Windows\\SysWOW64\\WindowsPowerShell\\v1.0\\powershell.exe',
  bits: 32,
  word: { encontrado: true, ruta: 'C:\\Office\\WINWORD.EXE', bits: 32 },
  avisos: [],
};

/**
 * Crea un puente con procesos falsos y devuelve tambien la lista de procesos
 * creados, para poder inspeccionarlos o simular caidas.
 */
function crearPuente({ comandos = {}, alEscribir, config = {}, resolucion = RESOLUCION, pid } = {}) {
  const procesos = [];
  const puente = new PuentePowershell({
    registro: () => {},
    resolver: () => resolucion,
    lanzarProceso: () => {
      const proceso = new ProcesoFalso({
        pid,
        alEscribir: (peticion, propio) => {
          alEscribir?.(peticion, propio);
          if (peticion.command === 'ping') {
            propio.responder({ id: peticion.id, ok: true, data: { pong: true } });
            return;
          }
          const respuesta = comandos[peticion.command];
          if (respuesta) propio.responder({ id: peticion.id, ...respuesta });
        },
      });
      procesos.push(proceso);
      return proceso;
    },
    tiempoArranque: 2000,
    tiempoMaximo: 2000,
    ...config,
  });
  return { puente, procesos, ultimo: () => procesos[procesos.length - 1] };
}

test('arranca, hace handshake y devuelve los datos del comando', async () => {
  const { puente } = crearPuente({ comandos: { document_info: { ok: true, data: { paginas: 3 } } } });
  assert.deepEqual(await puente.ejecutar('document_info'), { paginas: 3 });
  await puente.cerrar();
});

test('el handshake falla si el proceso no responde al ping', async () => {
  const puente = new PuentePowershell({
    registro: () => {},
    resolver: () => RESOLUCION,
    lanzarProceso: () => new ProcesoFalso(),
    tiempoArranque: 200,
  });

  await assert.rejects(() => puente.ejecutar('ping'), (error) => {
    assert.ok(error instanceof ErrorPuente);
    assert.match(error.message, /no arranco correctamente/);
    return true;
  });
});

test('estado refleja el puente antes y despues del arranque', async () => {
  const { puente } = crearPuente({ comandos: { ping: { ok: true, data: { pong: true } } } });

  const antes = puente.estado();
  assert.equal(antes.activo, false);
  assert.equal(antes.pid, null);
  assert.deepEqual(antes.word, { encontrado: false, ruta: null, bits: null });

  await puente.ejecutar('ping');
  const despues = puente.estado();
  assert.equal(despues.activo, true);
  assert.equal(despues.bitsPowerShell, 32);
  assert.deepEqual(despues.word, { encontrado: true, ruta: 'C:\\Office\\WINWORD.EXE', bits: 32 });
  assert.equal(despues.llamadasPendientes, 0);
  await puente.cerrar();
});

test('un error del servidor PowerShell se convierte en ErrorWord', async () => {
  const { puente } = crearPuente({
    comandos: { document_open: { ok: false, error: 'No hay documento' } },
  });

  await assert.rejects(() => puente.ejecutar('document_open', { path: 'x' }), (error) => {
    assert.ok(error instanceof ErrorWord);
    assert.equal(error.message, 'No hay documento');
    assert.equal(error.codigo, 'WORD');
    return true;
  });
  await puente.cerrar();
});

test('sin PowerShell compatible falla con ErrorArquitectura y explica por que', async () => {
  const { puente } = crearPuente({
    resolucion: {
      ejecutable: null,
      bits: null,
      word: { encontrado: true, ruta: 'C:\\Office\\WINWORD.EXE', bits: 32 },
      avisos: [],
      error: 'No se encontro un PowerShell de 32 bits',
      intentos: [{ ejecutable: 'C:\\x\\powershell.exe', ok: false, motivo: 'es de 64 bits y Word de 32' }],
    },
  });

  await assert.rejects(() => puente.ejecutar('ping'), (error) => {
    assert.ok(error instanceof ErrorArquitectura);
    assert.match(error.message, /No se encontro un PowerShell de 32 bits/);
    assert.match(error.message, /es de 64 bits y Word de 32/);
    return true;
  });
});

test('un comando de solo lectura se reintenta tras la muerte del proceso', async () => {
  let muertes = 0;
  const { puente } = crearPuente({
    comandos: { style_list: { ok: true, data: { count: 2 } } },
    alEscribir: (peticion, proceso) => {
      if (peticion.command === 'style_list' && muertes === 0) {
        muertes++;
        proceso.emit('exit', 1, null);
      }
    },
  });

  assert.deepEqual(await puente.ejecutar('style_list'), { count: 2 });
  assert.equal(muertes, 1);
  await puente.cerrar();
});

test('un comando que modifica el documento no se reintenta y lo advierte', async () => {
  const { puente } = crearPuente({
    alEscribir: (peticion, proceso) => {
      if (peticion.command === 'document_save') proceso.emit('exit', 1, null);
    },
  });

  await assert.rejects(() => puente.ejecutar('document_save'), (error) => {
    assert.ok(error instanceof ErrorPuente);
    assert.match(error.message, /NO se reintento/);
    return true;
  });
  await puente.cerrar().catch(() => {});
});

test('una llamada que vence su tiempo falla con ErrorTiempo', async () => {
  const { puente } = crearPuente({ config: { tiempoMaximo: 250 } });

  await assert.rejects(() => puente.ejecutar('document_open'), (error) => {
    assert.ok(error instanceof ErrorTiempo);
    assert.match(error.message, /Tiempo de espera agotado/);
    return true;
  });
  await puente.cerrar().catch(() => {});
});

test('la salida que no es JSON se registra y no rompe el protocolo', async () => {
  const avisos = [];
  const { puente, ultimo } = crearPuente();
  puente.registrar = (mensaje) => avisos.push(mensaje);

  await puente.asegurarArranque();
  ultimo().responderCrudo('banner de PowerShell\n');
  assert.ok(avisos.some((aviso) => aviso.includes('banner de PowerShell')));

  await puente.cerrar();
});

test('las respuestas con id desconocido no afectan a las llamadas pendientes', async () => {
  const { puente, ultimo } = crearPuente({ comandos: { ping: { ok: true, data: { pong: true } } } });

  await puente.asegurarArranque();
  ultimo().responder({ id: 999, ok: true, data: { tardia: true } });
  assert.deepEqual(await puente.ejecutar('ping'), { pong: true });
  await puente.cerrar();
});

test('diagnostico combina arquitectura, estado y prueba de COM', async () => {
  const { puente } = crearPuente({
    comandos: { diagnose: { ok: true, data: { comCreate: 'OK', wordVersion: '16.0' } } },
  });

  const diagnostico = await puente.diagnostico();
  assert.equal(diagnostico.arquitectura.bitsWord, 32);
  assert.equal(diagnostico.arquitectura.bitsPowerShell, 32);
  assert.equal(diagnostico.arquitectura.coinciden, true);
  assert.equal(diagnostico.com.comCreate, 'OK');
  assert.equal(diagnostico.puente.activo, true);
  await puente.cerrar();
});

test('diagnostico informa el fallo de COM en lugar de lanzarlo', async () => {
  const { puente } = crearPuente({
    comandos: { diagnose: { ok: false, error: 'TYPE_E_CANTLOADLIBRARY' } },
  });

  const diagnostico = await puente.diagnostico();
  assert.equal(diagnostico.com, null);
  assert.match(diagnostico.errorCom, /TYPE_E_CANTLOADLIBRARY/);
  await puente.cerrar();
});

test('cerrar envia quit y termina el proceso', async () => {
  const { puente, ultimo } = crearPuente({ comandos: { quit: { ok: true, data: { quitted: true } } } });

  await puente.asegurarArranque();
  const proceso = ultimo();
  await puente.cerrar();

  assert.ok(proceso.escrito.some((linea) => linea.includes('"quit"')));
  assert.equal(puente.estado().activo, false);
});

test('cerrar sin proceso activo no hace nada', async () => {
  const { puente } = crearPuente();
  await puente.cerrar();
  assert.equal(puente.estado().activo, false);
});

// ------------------------------------------------------------ ramas de fallo

test('la salida de stderr se registra sin romper el protocolo', async () => {
  const avisos = [];
  const { puente, ultimo } = crearPuente();
  puente.registrar = (mensaje) => avisos.push(mensaje);

  await puente.asegurarArranque();
  ultimo().stderr.emit('data', '   \n\t '); // tras trim: vacio, se ignora
  ultimo().stderr.emit('data', 'aviso del servidor PowerShell');
  assert.ok(avisos.includes('aviso del servidor PowerShell'));

  await puente.cerrar();
});

test('un error al lanzar el proceso deja el puente inactivo', async () => {
  const { puente, ultimo } = crearPuente();
  await puente.asegurarArranque();

  ultimo().emit('error', new Error('ENOENT: ejecutable no encontrado'));

  assert.equal(puente.estado().activo, false);
  assert.equal(puente.estado().pid, null);
});

test('el handshake exige que el ping responda pong verdadero', async () => {
  const puente = new PuentePowershell({
    registro: () => {},
    resolver: () => RESOLUCION,
    lanzarProceso: () =>
      new ProcesoFalso({
        alEscribir: (peticion, propio) => propio.responder({ id: peticion.id, ok: true, data: {} }),
      }),
    tiempoArranque: 500,
  });

  await assert.rejects(() => puente.ejecutar('ping'), (error) => {
    assert.ok(error instanceof ErrorPuente);
    assert.match(error.message, /no respondio al ping/);
    return true;
  });
});

test('el handshake convierte una respuesta ok:false en error de puente', async () => {
  const puente = new PuentePowershell({
    registro: () => {},
    resolver: () => RESOLUCION,
    lanzarProceso: () =>
      new ProcesoFalso({
        alEscribir: (peticion, propio) => propio.responder({ id: peticion.id, ok: false, error: 'exploto' }),
      }),
    tiempoArranque: 500,
  });

  await assert.rejects(() => puente.ejecutar('ping'), (error) => {
    assert.ok(error instanceof ErrorPuente);
    assert.match(error.message, /exploto/);
    return true;
  });
});

test('cerrar mata al proceso con kill directo cuando no hay pid', async () => {
  const { puente, ultimo } = crearPuente({
    pid: null,
    comandos: { quit: { ok: true, data: { quitted: true } } },
  });

  await puente.asegurarArranque();
  const proceso = ultimo();
  await puente.cerrar();

  assert.equal(proceso.killed, true, 'kill SIGKILL debia ejecutarse');
  assert.equal(puente.estado().activo, false);
});

test('un proceso cuyo kill lanza excepcion no rompe el cierre', async () => {
  const { puente, ultimo } = crearPuente({
    pid: null,
    comandos: { quit: { ok: true, data: { quitted: true } } },
  });

  await puente.asegurarArranque();
  const proceso = ultimo();
  proceso.kill = () => {
    throw new Error('kill roto');
  };

  await puente.cerrar(); // no debe lanzar
  assert.equal(puente.estado().activo, false);
});

test('si stdin ya no acepta datos la llamada falla sin reintentar', async () => {
  const { puente, ultimo } = crearPuente({ config: { reintentos: 0 } });
  await puente.asegurarArranque();
  ultimo().stdin.writable = false;

  await assert.rejects(() => puente.ejecutar('document_save'), (error) => {
    assert.ok(error instanceof ErrorPuente);
    assert.match(error.message, /no esta disponible/);
    return true;
  });
});

test('un fallo de escritura en stdin se convierte en ErrorPuente', async () => {
  const { puente, ultimo } = crearPuente({ config: { reintentos: 0 } });
  await puente.asegurarArranque();
  ultimo().fallarEscrituras = true;

  await assert.rejects(() => puente.ejecutar('document_save'), (error) => {
    assert.ok(error instanceof ErrorPuente);
    assert.match(error.message, /No se pudo enviar el comando/);
    return true;
  });
});

test('un error de escritura tardio que llega tras el timeout se ignora', async () => {
  const { puente, ultimo } = crearPuente({ config: { tiempoMaximo: 150, reintentos: 0 } });
  await puente.asegurarArranque();
  const proceso = ultimo();
  proceso.guardarDevolucion = true;

  await assert.rejects(() => puente.ejecutar('document_save'), (error) => {
    assert.ok(error instanceof ErrorTiempo);
    return true;
  });

  // El timeout ya limpio la peticion; el error llega despues y se descarta.
  proceso.devolucionPendiente?.(new Error('EPIPE'));
  assert.equal(puente.estado().llamadasPendientes, 0);
});

test('el error de stdin del proceso se descarta en silencio', async () => {
  const { puente, ultimo } = crearPuente();
  await puente.asegurarArranque();

  ultimo().stdin.emit('error', new Error('EPIPE'));

  assert.equal(puente.estado().activo, true);
  await puente.cerrar();
});

test('una respuesta tardia con error se registra', async () => {
  const avisos = [];
  const { puente, ultimo } = crearPuente();
  puente.registrar = (mensaje) => avisos.push(mensaje);

  await puente.asegurarArranque();
  ultimo().responder({ id: 999, ok: false, error: 'demasiado tarde' });

  assert.ok(avisos.some((a) => a.includes('respuesta tardia') && a.includes('demasiado tarde')));
  await puente.cerrar();
});

test('ok:false sin mensaje se convierte en ErrorWord generico', async () => {
  const { puente } = crearPuente({ comandos: { document_open: { ok: false } } });

  await assert.rejects(() => puente.ejecutar('document_open', { path: 'x' }), (error) => {
    assert.ok(error instanceof ErrorWord);
    assert.equal(error.message, 'Error desconocido en Word');
    return true;
  });
  await puente.cerrar();
});

test('el handshake trata data nula como sin pong', async () => {
  const puente = new PuentePowershell({
    registro: () => {},
    resolver: () => RESOLUCION,
    lanzarProceso: () =>
      new ProcesoFalso({
        alEscribir: (peticion, propio) => propio.responder({ id: peticion.id, ok: true, data: null }),
      }),
    tiempoArranque: 500,
  });

  await assert.rejects(() => puente.ejecutar('ping'), (error) => {
    assert.ok(error instanceof ErrorPuente);
    assert.match(error.message, /no respondio al ping/);
    return true;
  });
});

test('el stderr previo se anade al motivo de la caida del proceso', async () => {
  const { puente, ultimo } = crearPuente({ config: { reintentos: 0 } });
  await puente.asegurarArranque();
  const proceso = ultimo();

  const pendiente = puente.ejecutar('document_save');
  // Deja que la llamada registre su peticion antes de simular la caida.
  await new Promise((seguir) => setImmediate(seguir));
  proceso.stderr.emit('data', 'fallo grave al cargar el servidor COM');
  proceso.emit('exit', 1, null);

  await assert.rejects(pendiente, (error) => {
    assert.ok(error instanceof ErrorPuente);
    assert.match(error.message, /fallo grave al cargar el servidor COM/);
    return true;
  });
});

test('timeoutMs fuera de rango se ignora y usa el tiempo global', async () => {
  const { puente } = crearPuente({
    comandos: { document_info: { ok: true, data: { paginas: 1 } } },
  });

  assert.deepEqual(await puente.ejecutar('document_info', { timeoutMs: 999 }), { paginas: 1 });
  assert.deepEqual(await puente.ejecutar('document_info', { timeoutMs: 900001 }), { paginas: 1 });
  await puente.cerrar();
});

test('diagnostico sin ejecutable informa la arquitectura sin tocar COM', async () => {
  const { puente } = crearPuente({
    resolucion: { ...RESOLUCION, ejecutable: null, error: 'sin interprete utilizable' },
  });

  const diagnostico = await puente.diagnostico();
  assert.equal(diagnostico.com, null);
  assert.equal(diagnostico.errorCom, null);
  assert.equal(diagnostico.puente.activo, false);
  assert.match(diagnostico.arquitectura.error, /sin interprete utilizable/);
});
