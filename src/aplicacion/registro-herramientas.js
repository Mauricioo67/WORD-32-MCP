/**
 * Registro de herramientas MCP.
 *
 * Es una coleccion de definiciones validadas; no conoce el SDK de MCP ni el
 * puente de Word. Agregar una herramienta no obliga a tocar este archivo
 * (principio abierto/cerrado): basta con registrar otra definicion.
 */
import { ErrorHerramienta } from '../dominio/errores.js';

const PATRON_NOMBRE = /^[a-z][a-z0-9_]*$/;

/**
 * @typedef {object} DefinicionHerramienta
 * @property {string} nombre            Nombre publico (snake_case).
 * @property {string} descripcion       Texto que ve el agente.
 * @property {object} esquema           Forma de argumentos para zod.
 * @property {string} [comando]         Comando del servidor PowerShell.
 * @property {(argumentos: object) => Promise<any>} [ejecutar]
 *           Logica propia, para herramientas que no son un simple reenvio.
 *           No se usa en las herramientas de este servidor; todas son comandos.
 */

export class RegistroHerramientas {
  /** @type {Map<string, DefinicionHerramienta>} */
  #definiciones = new Map();

  /**
   * Registra una definicion ya construida. Devuelve el propio registro para
   * poder encadenar llamadas.
   * @param {DefinicionHerramienta} definicion
   * @returns {this}
   */
  definir(definicion) {
    this.#validar(definicion);
    this.#definiciones.set(definicion.nombre, definicion);
    return this;
  }

  /**
   * Registra varias definiciones de golpe.
   * @param {DefinicionHerramienta[]} definiciones
   * @returns {this}
   */
  definirTodas(definiciones) {
    if (!Array.isArray(definiciones)) {
      throw new ErrorHerramienta('Se esperaba una lista de definiciones');
    }
    for (const definicion of definiciones) this.definir(definicion);
    return this;
  }

  /**
   * @param {string} nombre
   * @returns {DefinicionHerramienta|undefined}
   */
  obtener(nombre) {
    return this.#definiciones.get(nombre);
  }

  /** @returns {DefinicionHerramienta[]} */
  listar() {
    return [...this.#definiciones.values()];
  }

  /** @returns {number} */
  get tamano() {
    return this.#definiciones.size;
  }

  /**
   * @param {DefinicionHerramienta} definicion
   * @returns {void}
   */
  #validar(definicion) {
    if (!definicion || typeof definicion !== 'object') {
      throw new ErrorHerramienta('La definicion debe ser un objeto');
    }
    const { nombre, descripcion, esquema, comando, ejecutar } = definicion;

    if (typeof nombre !== 'string' || !PATRON_NOMBRE.test(nombre)) {
      throw new ErrorHerramienta(`Nombre de herramienta invalido: ${JSON.stringify(nombre)}`);
    }
    if (this.#definiciones.has(nombre)) {
      throw new ErrorHerramienta(`Herramienta duplicada: ${nombre}`);
    }
    if (typeof descripcion !== 'string' || descripcion.trim() === '') {
      throw new ErrorHerramienta(`La herramienta "${nombre}" necesita una descripcion`);
    }
    if (!esquema || typeof esquema !== 'object' || Array.isArray(esquema)) {
      throw new ErrorHerramienta(`La herramienta "${nombre}" necesita un esquema de objeto`);
    }
    const tieneComando = typeof comando === 'string' && comando !== '';
    const tieneLogica = typeof ejecutar === 'function';
    if (tieneComando === tieneLogica) {
      throw new ErrorHerramienta(
        `La herramienta "${nombre}" debe declarar exactamente una via: comando o ejecutar`
      );
    }
  }
}
