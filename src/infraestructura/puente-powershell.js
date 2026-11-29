/**
 * Adaptador del puerto `PuertoWord` sobre un proceso PowerShell persistente.
 *
 * El proceso mantiene viva la instancia de Word (COM) y el documento abierto
 * entre llamadas. Responsabilidades de esta clase:
 *  - lanzar el PowerShell de la MISMA arquitectura que Word (ver resolvedor),
 *  - validar el arranque con un ping real,
 *  - recuperarse solo si el proceso muere,
 *  - matar el arbol de procesos cuando una llamada vence su timeout.
 */
import { spawn, spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { ErrorArquitectura, ErrorPuente, ErrorTiempo, ErrorWord } from '../dominio/errores.js';
import { resolverPowerShell } from './resolvedor-powershell.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const GUION = path.join(__dirname, '..', '..', 'powershell', 'word_server.ps1');

/**
 * Comandos que se pueden reintentar sin riesgo cuando el proceso murio antes de
 * responder: son de solo lectura o no dejan estado a medias.
 */
const REINTENTABLES = new Set([
  'ping',
  'diagnose',
  'style_list',
  'font_list',
  'document_info',
  'document_list',
  'document_get_text',
  'selection_get_text',
  'selection_get_info',
  'paragraph_get',
  'selection_font_get',
  'macro_list',
  'table_get',
  'comment_list',
]);

export class PuentePowershell {
  #hijo = null;
  #buffer = '';
  #colaError = '';
  #siguienteId = 1;
  #pendientes = new Map();
  #arrancando = null;
  #info = null;
  #cerrando = false;
  #resolver;
  #lanzarProceso;
  #cwd;

  /**
   * @param {object} [opciones]
   * @param {number} [opciones.tiempoMaximo] Tiempo por defecto de cada llamada.
   * @param {number} [opciones.tiempoArranque] Tiempo maximo del handshake.
   * @param {number} [opciones.reintentos] Reintentos de comandos de solo lectura.
   * @param {(mensaje: string) => void} [opciones.registro] Destino de los avisos.
   * @param {() => import('./resolvedor-powershell.js').PowerShellResuelto} [opciones.resolver]
   *        Inyectable para pruebas.
   * @param {(ejecutable: string, argumentos: string[], opciones: object) => import('node:child_process').ChildProcess} [opciones.lanzarProceso]
   *        Inyectable para pruebas.
   * @param {string} [opciones.cwd] Directorio de trabajo heredado por el
   *        proceso de PowerShell. Por defecto, el directorio actual al
   *        construir el puente: es la carpeta del agente y contra la que se
   *        resuelven las rutas relativas (ver aplicacion/rutas).
   */
  constructor({
    tiempoMaximo = 120000,
    tiempoArranque = 30000,
    reintentos = 1,
    registro = null,
    resolver = resolverPowerShell,
    lanzarProceso = spawn,
    cwd = process.cwd(),
  } = {}) {
    this.tiempoMaximo = tiempoMaximo;
    this.tiempoArranque = tiempoArranque;
    this.reintentos = reintentos;
    this.registrar = registro || ((mensaje) => console.error(`[word-mcp:ps] ${mensaje}`));
    this.#resolver = resolver;
    this.#lanzarProceso = lanzarProceso;
    this.#cwd = cwd;
  }

  // ------------------------------------------------------------- arranque

  /**
   * Arranca el proceso si hace falta y espera a que responda el ping.
   * @returns {Promise<import('./resolvedor-powershell.js').PowerShellResuelto>}
   */
  async asegurarArranque() {
    if (this.#hijo && !this.#hijo.killed) return this.#info;
    if (this.#arrancando) return this.#arrancando;

    this.#arrancando = (async () => {
      const resuelto = this.#resolver();
      if (!resuelto.ejecutable) {
        const detalle = (resuelto.intentos || [])
          .map((intento) => `${intento.ejecutable}: ${intento.motivo}`)
          .join(' | ');
        const word = resuelto.word?.encontrado
          ? `${resuelto.word.ruta} (${resuelto.word.bits} bits)`
          : 'no encontrado';
        throw new ErrorArquitectura(
          `${resuelto.error || 'No se pudo resolver PowerShell'}. Word detectado: ${word}.` +
            (detalle ? ` Intentos: ${detalle}` : '')
        );
      }

      this.#info = resuelto;
      for (const aviso of resuelto.avisos || []) this.registrar(`aviso: ${aviso}`);
      this.registrar(
        `PowerShell: ${resuelto.ejecutable} (${resuelto.bits ?? '?'} bits), ` +
          `Word: ${resuelto.word?.bits ?? '?'} bits`
      );

      this.#lanzar(resuelto.ejecutable);
      await this.#handshake();
      return this.#info;
    })();

    try {
      return await this.#arrancando;
    } finally {
      this.#arrancando = null;
    }
  }

  /** @param {string} ejecutable */
  #lanzar(ejecutable) {
    this.#buffer = '';
    this.#colaError = '';

    const hijo = this.#lanzarProceso(
      ejecutable,
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', GUION],
      { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true, cwd: this.#cwd }
    );
    this.#hijo = hijo;

    hijo.stdout.setEncoding('utf8');
    hijo.stdout.on('data', (trozo) => this.#procesarSalida(trozo));

    hijo.stderr.setEncoding('utf8');
    hijo.stderr.on('data', (trozo) => {
      const texto = String(trozo).trim();
      if (!texto) return;
      this.#colaError = `${this.#colaError}\n${texto}`.slice(-4000);
      this.registrar(texto);
    });

    hijo.on('error', (error) => {
      this.#rechazarPendientes(`No se pudo lanzar PowerShell (${ejecutable}): ${error.message}`);
      this.#hijo = null;
    });

    hijo.on('exit', (codigo, senal) => {
      // Un cierre provocado por nosotros no se reporta como fallo.
      if (this.#cerrando) {
        this.#hijo = null;
        return;
      }
      const detalle = this.#colaError.trim();
      const motivo = senal
        ? `El proceso de PowerShell termino por la senal ${senal}`
        : `El proceso de PowerShell termino (codigo ${codigo})`;
      const resumen = detalle ? ` Detalle: ${detalle.split('\n').slice(-3).join(' ')}` : '';
      this.#rechazarPendientes(motivo + resumen);
      this.#hijo = null;
      this.#buffer = '';
    });

    hijo.stdin.on('error', () => { /* lo reporta el evento exit */ });
  }

  /** @returns {Promise<void>} */
  async #handshake() {
    const id = this.#siguienteId++;
    const carga = JSON.stringify({ id, command: 'ping', args: {} }) + '\n';
    try {
      const datos = await this.#enviar(id, carga, 'ping', this.tiempoArranque);
      if (!datos || datos.pong !== true) {
        throw new ErrorPuente('El servidor PowerShell no respondio al ping');
      }
    } catch (error) {
      this.#matarArbol();
      throw new ErrorPuente(`El servidor PowerShell no arranco correctamente: ${error.message}`);
    }
  }

  // -------------------------------------------------------------- entrada

  /** @param {string} trozo */
  #procesarSalida(trozo) {
    this.#buffer += trozo;
    let indice;
    while ((indice = this.#buffer.indexOf('\n')) !== -1) {
      const crudo = this.#buffer.slice(0, indice);
      this.#buffer = this.#buffer.slice(indice + 1);
      const linea = crudo.replace(/^\uFEFF/, '').trim();
      if (!linea) continue;

      let mensaje;
      try {
        mensaje = JSON.parse(linea);
      } catch {
        // Salida que no es JSON (banner de PowerShell, avisos de Word).
        this.registrar(linea.slice(0, 400));
        continue;
      }

      const pendiente = this.#pendientes.get(mensaje.id);
      if (!pendiente) {
        if (mensaje.error) this.registrar(`respuesta tardia (id ${mensaje.id}): ${mensaje.error}`);
        continue;
      }
      clearTimeout(pendiente.temporizador);
      this.#pendientes.delete(mensaje.id);

      if (mensaje.ok) pendiente.resolver(mensaje.data);
      else pendiente.rechazar(new ErrorWord(mensaje.error || 'Error desconocido en Word'));
    }
  }

  /** @param {string} mensaje */
  #rechazarPendientes(mensaje) {
    for (const pendiente of this.#pendientes.values()) {
      clearTimeout(pendiente.temporizador);
      pendiente.rechazar(new ErrorPuente(mensaje));
    }
    this.#pendientes.clear();
  }

  /** Mata el proceso y su descendencia (incluido el Word lanzado por COM). */
  #matarArbol() {
    const hijo = this.#hijo;
    this.#hijo = null;
    if (!hijo || hijo.killed) return;
    try {
      if (process.platform === 'win32' && hijo.pid) {
        spawnSync('taskkill', ['/F', '/T', '/PID', String(hijo.pid)], {
          windowsHide: true,
          stdio: 'ignore',
        });
      } else {
        hijo.kill('SIGKILL');
      }
    } catch {
      try { hijo.kill(); } catch { /* ignorar */ }
    }
  }

  // ------------------------------------------------------------- llamadas

  /**
   * @param {number} id
   * @param {string} carga linea JSON terminada en salto de linea
   * @param {string} comando
   * @param {number} tiempoMaximo
   * @returns {Promise<any>}
   */
  #enviar(id, carga, comando, tiempoMaximo) {
    return new Promise((resolver, rechazar) => {
      const hijo = this.#hijo;
      if (!hijo || !hijo.stdin.writable) {
        rechazar(new ErrorPuente('El proceso de PowerShell no esta disponible'));
        return;
      }

      const temporizador = setTimeout(() => {
        if (!this.#pendientes.has(id)) return;
        this.#pendientes.delete(id);
        rechazar(
          new ErrorTiempo(
            `Tiempo de espera agotado para "${comando}" (${tiempoMaximo} ms). ` +
              'Se reinicio el proceso de PowerShell para no dejar la sesion bloqueada.'
          )
        );
        this.#matarArbol();
        this.#rechazarPendientes('El proceso de PowerShell se reinicio tras un timeout');
      }, tiempoMaximo);

      this.#pendientes.set(id, { resolver, rechazar, temporizador, comando });

      hijo.stdin.write(carga, (error) => {
        if (!error) return;
        if (!this.#pendientes.has(id)) return;
        clearTimeout(temporizador);
        this.#pendientes.delete(id);
        rechazar(new ErrorPuente(`No se pudo enviar el comando "${comando}": ${error.message}`));
      });
    });
  }

  /**
   * Envia un comando al servidor de Word.
   * @param {string} comando
   * @param {object} [argumentos]
   * @param {{ tiempoMaximo?: number }} [opciones]
   * @returns {Promise<any>}
   */
  async ejecutar(comando, argumentos = {}, opciones = {}, intento = 0) {
    await this.asegurarArranque();

    const id = this.#siguienteId++;
    const carga = { ...argumentos };

    // tiempoMs por operacion: permite ampliar la espera en tareas lentas (abrir
    // archivos grandes, imprimir, exportar PDF) sin tocar el valor global.
    let tiempoMaximo = opciones.tiempoMaximo ?? this.tiempoMaximo;
    const solicitado = carga.timeoutMs;
    delete carga.timeoutMs;
    if (typeof solicitado === 'number' && solicitado >= 1000 && solicitado <= 900000) {
      tiempoMaximo = solicitado;
    }

    const linea = JSON.stringify({ id, command: comando, args: carga }) + '\n';

    try {
      return await this.#enviar(id, linea, comando, tiempoMaximo);
    } catch (error) {
      const recuperable = error instanceof ErrorPuente;
      const quedanIntentos = intento < this.reintentos;
      if (!recuperable || !quedanIntentos) throw error;

      this.#matarArbol();
      if (!REINTENTABLES.has(comando)) {
        throw new ErrorPuente(
          `${error.message} La operacion NO se reintento automaticamente porque puede ` +
            'modificar el documento; vuelve a intentarlo.'
        );
      }

      this.registrar(`reintentando "${comando}" tras perder el proceso`);
      await new Promise((seguir) => setTimeout(seguir, 300));
      return this.ejecutar(comando, argumentos, opciones, intento + 1);
    }
  }

  // ------------------------------------------------------------ consultas

  /** @returns {import('../aplicacion/puerto-word.js').EstadoPuente} */
  estado() {
    return {
      activo: Boolean(this.#hijo) && !this.#hijo.killed,
      pid: this.#hijo?.pid ?? null,
      powershell: this.#info?.ejecutable ?? null,
      bitsPowerShell: this.#info?.bits ?? null,
      word: {
        encontrado: Boolean(this.#info?.word?.encontrado),
        ruta: this.#info?.word?.ruta ?? null,
        bits: this.#info?.word?.bits ?? null,
      },
      avisos: this.#info?.avisos ?? [],
      llamadasPendientes: this.#pendientes.size,
    };
  }

  /** @returns {Promise<import('../aplicacion/puerto-word.js').DiagnosticoEntorno>} */
  async diagnostico() {
    const resuelto = this.#resolver();
    const arquitectura = {
      wordEncontrado: resuelto.word?.encontrado ?? false,
      rutaWord: resuelto.word?.ruta ?? null,
      bitsWord: resuelto.word?.bits ?? null,
      powershell: resuelto.ejecutable,
      bitsPowerShell: resuelto.bits,
      coinciden:
        resuelto.word?.bits && resuelto.bits ? resuelto.word.bits === resuelto.bits : null,
      avisos: resuelto.avisos ?? [],
      error: resuelto.error ?? null,
      intentos: resuelto.intentos ?? null,
    };

    const salida = { arquitectura, puente: null, com: null, errorCom: null };
    if (resuelto.ejecutable) {
      try {
        salida.com = await this.ejecutar('diagnose', { timeoutMs: 45000 });
      } catch (error) {
        // Un fallo de COM aqui es informacion, no una excepcion del servidor.
        salida.errorCom = error.message;
      }
    }

    // El estado se toma al final: describe el puente tal como quedo tras la prueba.
    salida.puente = this.estado();
    return salida;
  }

  /** Cierra Word y el proceso del puente. @returns {Promise<void>} */
  async cerrar() {
    if (!this.#hijo) return;
    this.#cerrando = true;
    try {
      await this.ejecutar('quit', {});
    } catch { /* el proceso pudo morir antes */ }
    try { this.#hijo?.stdin.end(); } catch { /* ignorar */ }
    this.#matarArbol();
    this.#cerrando = false;
  }
}
