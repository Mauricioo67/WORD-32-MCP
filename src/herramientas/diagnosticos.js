// Herramientas de diagnostico: diagnose y word_health.
// `diagnose` es un comando declarativo del servidor PowerShell; `word_health`
// tiene logica propia porque responde con el estado del puente en Node (no
// existe ese comando en PowerShell) e informa el directorio donde se
// resuelven las rutas relativas.

export const herramientas = [
  {
    nombre: 'diagnose',
    descripcion:
      'Devuelve el diagnóstico del entorno: si encuentra Word, su ruta, arquitectura (32/64 bits), el PowerShell que usaría y el estado del puente.',
    comando: 'diagnose',
    esquema: {},
  },
  {
    nombre: 'word_health',
    descripcion: 'Devuelve el estado actual del servidor: Word abierto, pid del proceso de PowerShell, arquitectura detectada, estado del puente y el directorio donde se crean los archivos con rutas relativas.',
    esquema: {},
    ejecutar: async (_argumentos, { puerto }) => {
      const estado = typeof puerto?.estado === 'function' ? puerto.estado() : { activo: false };
      return { ...estado, directorioTrabajo: process.cwd() };
    },
  },
];
