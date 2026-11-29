/**
 * Caso de uso: ejecutar una herramienta del registro contra el puerto de Word.
 *
 * Es el unico lugar donde se decide si una herramienta es un simple reenvio o
 * tiene logica propia, donde se normalizan los argumentos y donde toda ruta
 * relativa se convierte en absoluta contra el directorio desde el que se
 * arranco el servidor (el directorio del agente que lo invoco).
 */
import { ErrorHerramienta } from '../dominio/errores.js';
import { resolverRuta } from '../dominio/rutas.js';

/** Limites de timeoutMs que el puente acepta por operacion (ms). */
const TIEMPO_MINIMO = 1000;
const TIEMPO_MAXIMO = 900000;

/**
 * Valida timeoutMs en estricto: fuera de rango es un error del cliente, no una
 * peticion que se ignora en silencio (antes el puente la descartaba y la
 * espera ampliada nunca existia).
 * @param {object} argumentos
 */
function validarTiempoMaximo(argumentos) {
  const tiempo = argumentos.timeoutMs;
  if (tiempo === undefined) return;
  const valido =
    typeof tiempo === 'number' &&
    Number.isInteger(tiempo) &&
    tiempo >= TIEMPO_MINIMO &&
    tiempo <= TIEMPO_MAXIMO;
  if (!valido) {
    throw new ErrorHerramienta(
      `Input validation error: timeoutMs debe ser un entero entre ${TIEMPO_MINIMO} y ${TIEMPO_MAXIMO} (recibido: ${JSON.stringify(tiempo)})`
    );
  }
}

/**
 * @param {object} dependencias
 * @param {import('./registro-herramientas.js').RegistroHerramientas} dependencias.registro
 * @param {(comando: string, argumentos?: object) => Promise<any>} dependencias.ejecutar
 * @param {import('./puerto-word.js').PuertoWord} dependencias.puerto
 * @param {string} [dependencias.base] Directorio contra el que se resuelven las
 *        rutas relativas. Por defecto, process.cwd() al construir el caso de uso.
 * @returns {(nombre: string, argumentos?: object) => Promise<any>}
 */
export function crearEjecutarHerramienta({ registro, ejecutar, puerto, base = process.cwd() }) {
  // Un unico punto de envio: reenvios y herramientas con logica propia (por
  // ejemplo document_batch) comparten la misma normalizacion de rutas.
  const enviar = (comando, argumentos = {}) => {
    const args = { ...argumentos };
    validarTiempoMaximo(args);
    if (typeof args.path === 'string' && args.path.trim() !== '') {
      args.path = resolverRuta(args.path, base);
    }
    return ejecutar(comando, args);
  };

  return async function ejecutarHerramienta(nombre, argumentos = {}) {
    const definicion = registro.obtener(nombre);
    if (!definicion) {
      throw new ErrorHerramienta(`Herramienta desconocida: ${nombre}`);
    }

    const args = argumentos && typeof argumentos === 'object' ? argumentos : {};

    // Las herramientas con logica propia reciben el caso de uso completo
    if (typeof definicion.ejecutar === 'function') {
      return definicion.ejecutar(args, { ejecutar: enviar, puerto });
    }

    return enviar(definicion.comando, args);
  };
}