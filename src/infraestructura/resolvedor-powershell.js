/**
 * Resolucion del interprete de PowerShell adecuado para hablar con Word por COM.
 *
 * Por que existe este archivo: Word solo expone su servidor COM a procesos de SU
 * MISMA arquitectura. Si Word esta instalado en 32 bits y el proceso que hace
 * `New-Object -ComObject Word.Application` es de 64 bits, la llamada falla con
 * TYPE_E_CANTLOADLIBRARY (0x80029C4A) o el objeto se crea a medias y revienta al
 * primer acceso. Ese es exactamente el sintoma de "no encuentra el COM de Word".
 *
 * Estrategia:
 *  1. Leer la arquitectura real de WINWORD.EXE desde su cabecera PE (no del path).
 *  2. Elegir el PowerShell de esa misma arquitectura.
 *  3. Verificar en ejecucion que el interprete elegido tiene esa arquitectura.
 *
 * Variables de entorno:
 *  - WORD_MCP_POWERSHELL    ruta explicita a powershell.exe
 *  - WORD_MCP_WORD_BITNESS  32 | 64 (fuerza la arquitectura esperada)
 */
import { spawnSync } from 'node:child_process';
import { existsSync, openSync, readSync, closeSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PS_X86 = 'C:\\Windows\\SysWOW64\\WindowsPowerShell\\v1.0\\powershell.exe';
const PS_X64 = 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe';

const MAQUINA_X86 = 0x014c;
const MAQUINA_X64 = 0x8664;
const MAQUINA_ARM64 = 0xaa64;

/**
 * Constantes de deteccion: una sola fuente para Node y PowerShell.
 * El CLSID del servidor COM y las rutas candidatas de WINWORD.EXE viven en
 * `config/deteccion-word.json`, que tambien leen `comun.ps1` (Find-WordExe) y
 * `aplicacion.ps1` (diagnose). Si se duplicaran en los dos lenguajes, podrian
 * divergir: Node diria "no encontrado" mientras PowerShell diria lo contrario.
 * Si falta el archivo, la instalacion esta incompleta y conviene fallar claro.
 */
const RUTA_DETECCION = path.join(
  path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'config', 'deteccion-word.json'
);

/**
 * Lee y valida el archivo compartido de deteccion.
 * @param {string} [ruta] Ruta del JSON (se inyecta en pruebas).
 * @returns {{ clsid: string, rutasWord: string[] }}
 */
export function cargarDeteccion(ruta = RUTA_DETECCION) {
  let cfg;
  try {
    cfg = JSON.parse(readFileSync(ruta, 'utf8'));
  } catch (error) {
    throw new Error(
      `No se pudo leer ${ruta}: instalacion incompleta o corrupta (${error.message})`,
      { cause: error }
    );
  }
  if (typeof cfg.clsid !== 'string' || !Array.isArray(cfg.rutasWord)) {
    throw new Error(`${ruta} no tiene el formato esperado: faltan "clsid" o "rutasWord"`);
  }
  return { clsid: cfg.clsid, rutasWord: [...cfg.rutasWord] };
}

const DETECCION = cargarDeteccion();

/** CLSID del servidor COM de Word. */
const CLSID_WORD = DETECCION.clsid;

/** Rutas candidatas de WINWORD.EXE, de la mas probable a la menos. */
const RUTAS_WORD = DETECCION.rutasWord;

/**
 * Lee la arquitectura real de un ejecutable a partir de su cabecera PE.
 * @param {string} rutaEjecutable
 * @returns {32|64|null} null si no es un PE legible.
 */
export function bitsDelEjecutable(rutaEjecutable) {
  let descriptor;
  try {
    descriptor = openSync(rutaEjecutable, 'r');
    // Cabecera DOS: e_lfanew (offset 0x3C) apunta a la cabecera PE.
    const dos = Buffer.alloc(0x40);
    readSync(descriptor, dos, 0, 0x40, 0);
    if (dos.readUInt16LE(0) !== 0x5a4d) return null; // "MZ"
    const desplazamientoPE = dos.readUInt32LE(0x3c);
    const cabecera = Buffer.alloc(6);
    readSync(descriptor, cabecera, 0, 6, desplazamientoPE);
    if (cabecera.readUInt32LE(0) !== 0x00004550) return null; // "PE\0\0"
    const maquina = cabecera.readUInt16LE(4);
    if (maquina === MAQUINA_X86) return 32;
    if (maquina === MAQUINA_X64 || maquina === MAQUINA_ARM64) return 64;
    return null;
  } catch {
    return null;
  } finally {
    if (descriptor !== undefined) {
      try { closeSync(descriptor); } catch { /* ignorar */ }
    }
  }
}

/**
 * @param {string[]} argumentos
 * @returns {string} stdout o cadena vacia si el comando falla.
 */
function consultarRegistro(argumentos) {
  const resultado = spawnSync('reg.exe', ['query', ...argumentos], {
    encoding: 'utf8',
    windowsHide: true,
  });
  return resultado.status === 0 ? resultado.stdout : '';
}

/**
 * Ruta de WINWORD.EXE registrada como servidor COM de Word.
 * @param {boolean} vista32 consultar la vista de 32 bits del registro.
 * @returns {string|null}
 */
function rutaServidorCom(vista32) {
  const salida = consultarRegistro([
    `HKLM\\SOFTWARE\\Classes\\CLSID\\${CLSID_WORD}\\LocalServer32`,
    ...(vista32 ? ['/reg:32'] : []),
  ]);
  const coincidencia = salida.match(/REG_SZ\s+"?([^"\r\n]*WINWORD\.EXE)"?/i);
  if (!coincidencia) return null;
  return coincidencia[1].trim().replace(/^"|"$/g, '');
}

/** @returns {string[]} rutas existentes declaradas en el registro. */
function candidatasDelRegistro() {
  const encontradas = [];
  for (const vista32 of [true, false]) {
    const ruta = rutaServidorCom(vista32);
    if (ruta && existsSync(ruta)) encontradas.push(ruta);
  }
  return encontradas;
}

/**
 * @typedef {object} WordDetectado
 * @property {boolean} encontrado
 * @property {string|null} ruta
 * @property {32|64|null} bits
 * @property {boolean} forzado
 * @property {Array<{ ruta: string, bits: 32|64|null }>} [probadas]
 */

/**
 * Detecta la instalacion de Word y su arquitectura.
 * @param {{ existe?: (ruta: string) => boolean, leerBits?: (ruta: string) => 32|64|null }} [opciones]
 *           Dependencias inyectables para pruebas.
 * @returns {WordDetectado}
 */
export function detectarWord({ existe = existsSync, leerBits = bitsDelEjecutable } = {}) {
  const forzado = Number(process.env.WORD_MCP_WORD_BITNESS);
  const probadas = [];
  const vistas = new Set();

  for (const candidata of [...candidatasDelRegistro(), ...RUTAS_WORD]) {
    const clave = candidata.toLowerCase();
    if (vistas.has(clave)) continue;
    vistas.add(clave);
    if (!existe(candidata)) continue;

    const bits = leerBits(candidata);
    probadas.push({ ruta: candidata, bits });

    if (forzado === 32 || forzado === 64) {
      return { encontrado: true, ruta: candidata, bits: forzado, forzado: true };
    }
    if (bits === 32 || bits === 64) {
      return { encontrado: true, ruta: candidata, bits, forzado: false };
    }
  }

  return {
    encontrado: false,
    ruta: null,
    bits: forzado === 32 || forzado === 64 ? forzado : null,
    forzado: false,
    probadas,
  };
}

/**
 * Arquitectura real de un powershell.exe concreto.
 * @param {string} ejecutable
 * @returns {32|64|null}
 */
export function bitsDePowerShell(ejecutable) {
  if (!existsSync(ejecutable)) return null;
  const resultado = spawnSync(
    ejecutable,
    ['-NoProfile', '-NonInteractive', '-Command', '[Environment]::Is64BitProcess'],
    { encoding: 'utf8', windowsHide: true, timeout: 20000 }
  );
  if (resultado.status !== 0 || !resultado.stdout) return null;
  return resultado.stdout.trim().toLowerCase() === 'true' ? 64 : 32;
}

/**
 * @typedef {object} PowerShellResuelto
 * @property {string|null} ejecutable
 * @property {32|64|null} bits
 * @property {WordDetectado} word
 * @property {string[]} avisos
 * @property {string} [error]
 * @property {Array<{ ejecutable: string, ok?: boolean, motivo?: string }>} [intentos]
 */

/**
 * Elige el PowerShell que corresponde a la arquitectura de Word.
 *
 * Todas las dependencias del sistema son opcionales e inyectables para que las
 * pruebas puedan cubrir cada rama sin tocar el registro ni el disco real.
 * @param {object} [opciones]
 * @param {boolean} [opciones.verificarBits] Comprueba la arquitectura real del interprete.
 * @param {string} [opciones.plataforma] Valor de process.platform (para pruebas).
 * @param {() => WordDetectado} [opciones.detectar] Deteccion de Word (para pruebas).
 * @param {(ruta: string) => boolean} [opciones.existe] Existencia de archivos (para pruebas).
 * @param {(ejecutable: string) => 32|64|null} [opciones.medirBits] Arquitectura del interprete (para pruebas).
 * @returns {PowerShellResuelto}
 */
export function resolverPowerShell({
  verificarBits = true,
  plataforma = process.platform,
  detectar = detectarWord,
  existe = existsSync,
  medirBits = bitsDePowerShell,
} = {}) {
  if (plataforma !== 'win32') {
    return {
      ejecutable: process.env.WORD_MCP_POWERSHELL || 'powershell',
      bits: null,
      word: detectar(),
      avisos: ['Sistema no Windows: COM de Word no disponible'],
    };
  }

  const word = detectar();
  const avisos = [];
  const rutaForzada = process.env.WORD_MCP_POWERSHELL;

  if (rutaForzada) {
    const bits = verificarBits ? medirBits(rutaForzada) : null;
    if (word.bits && bits && bits !== word.bits) {
      avisos.push(
        `WORD_MCP_POWERSHELL apunta a PowerShell de ${bits} bits pero Word es de ${word.bits} bits`
      );
    }
    return { ejecutable: rutaForzada, bits, word, avisos };
  }

  // Sin arquitectura conocida se prueba 32 bits primero: es el caso mas comun
  // de Office de escritorio y el de este equipo.
  const deseada = word.bits === 64 ? 64 : word.bits === 32 ? 32 : null;
  const candidatos = deseada === 64 ? [PS_X64, PS_X86] : [PS_X86, PS_X64];

  const intentos = [];
  for (const ejecutable of candidatos) {
    if (!existe(ejecutable)) {
      intentos.push({ ejecutable, ok: false, motivo: 'no existe' });
      continue;
    }
    if (!verificarBits) return { ejecutable, bits: deseada, word, avisos, intentos };

    const bits = medirBits(ejecutable);
    if (bits === null) {
      intentos.push({ ejecutable, ok: false, motivo: 'no respondio a la comprobacion' });
      continue;
    }
    if (deseada && bits !== deseada) {
      intentos.push({ ejecutable, ok: false, motivo: `es de ${bits} bits y Word de ${deseada}` });
      continue;
    }
    intentos.push({ ejecutable, ok: true });
    return { ejecutable, bits, word, avisos, intentos };
  }

  // Ultimo recurso: el PowerShell del PATH.
  const bits = verificarBits ? medirBits('powershell') : null;
  if (bits !== null && (!deseada || bits === deseada)) {
    avisos.push('Se usa el PowerShell del PATH: no se encontro el de SysWOW64/System32');
    return { ejecutable: 'powershell', bits, word, avisos, intentos };
  }

  return {
    ejecutable: null,
    bits: null,
    word,
    avisos,
    intentos,
    error: deseada
      ? `No se encontro un PowerShell de ${deseada} bits (Word es de ${deseada} bits)`
      : 'No se encontro ningun PowerShell utilizable',
  };
}
