/**
 * Errores del dominio. Todos llevan un `codigo` estable para que los clientes MCP
 * puedan distinguir un fallo de arquitectura de un fallo de Word.
 */

/** Error base del servidor. */
export class ErrorWordMCP extends Error {
  /**
   * @param {string} mensaje
   * @param {{ codigo?: string, causa?: Error }} [opciones]
   */
  constructor(mensaje, { codigo = 'ERROR', causa } = {}) {
    super(mensaje, causa ? { cause: causa } : undefined);
    this.name = 'ErrorWordMCP';
    this.codigo = codigo;
  }
}

/** No se encontro un PowerShell de la arquitectura que Word necesita. */
export class ErrorArquitectura extends ErrorWordMCP {
  constructor(mensaje, opciones = {}) {
    super(mensaje, { ...opciones, codigo: 'ARQUITECTURA' });
    this.name = 'ErrorArquitectura';
  }
}

/** El proceso de PowerShell no esta disponible o murio. */
export class ErrorPuente extends ErrorWordMCP {
  constructor(mensaje, opciones = {}) {
    super(mensaje, { ...opciones, codigo: 'PUENTE' });
    this.name = 'ErrorPuente';
  }
}

/** Una operacion excedio su tiempo de espera. */
export class ErrorTiempo extends ErrorWordMCP {
  constructor(mensaje, opciones = {}) {
    super(mensaje, { ...opciones, codigo: 'TIEMPO' });
    this.name = 'ErrorTiempo';
  }
}

/** La definicion de una herramienta es invalida (fallo de programacion). */
export class ErrorHerramienta extends ErrorWordMCP {
  constructor(mensaje, opciones = {}) {
    super(mensaje, { ...opciones, codigo: 'HERRAMIENTA' });
    this.name = 'ErrorHerramienta';
  }
}

/** Word rechazo la operacion (error devuelto por el servidor PowerShell). */
export class ErrorWord extends ErrorWordMCP {
  constructor(mensaje, opciones = {}) {
    super(mensaje, { ...opciones, codigo: 'WORD' });
    this.name = 'ErrorWord';
  }
}
