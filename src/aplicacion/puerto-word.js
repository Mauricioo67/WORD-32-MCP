/**
 * Puerto de salida hacia Word.
 *
 * La capa de aplicacion no sabe si Word se controla por COM, por un proceso
 * PowerShell o por un doble de prueba: solo conoce esta interfaz. Cualquier
 * implementacion (hoy `infraestructura/puente-powershell.js`) debe cumplirla.
 *
 * @typedef {object} PuertoWord
 * @property {(comando: string, argumentos?: object, opciones?: { tiempoMaximo?: number }) => Promise<any>} ejecutar
 *   Envia un comando al servidor de Word y devuelve sus datos.
 * @property {() => EstadoPuente} estado
 *   Estado del puente, sin tocar Word.
 * @property {() => Promise<DiagnosticoEntorno>} diagnostico
 *   Arquitectura detectada, estado del puente y prueba real de COM.
 * @property {() => Promise<void>} cerrar
 *   Cierra Word y el proceso del puente.
 */

/**
 * @typedef {object} EstadoPuente
 * @property {boolean} activo
 * @property {number|null} pid
 * @property {string|null} powershell
 * @property {number|null} bitsPowerShell
 * @property {{ encontrado: boolean, ruta: string|null, bits: number|null }} word
 * @property {string[]} avisos
 * @property {number} llamadasPendientes
 */

/**
 * @typedef {object} DiagnosticoEntorno
 * @property {object} arquitectura
 * @property {EstadoPuente} puente
 * @property {object|null} com
 * @property {string|null} errorCom
 */

export {};
