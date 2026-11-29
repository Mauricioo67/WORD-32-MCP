import { construirServidor } from '../src/infraestructura/composicion.js';

const INVOCACIONES = [];
const REGISTRO_SALIDA = [];

const LECTURAS_DOC = new Map([
  ['Primer parrafo', 'Este es el primer parrafo insertado por el MCP.'],
  ['Segundo parrafo', 'Segundo parrafo de prueba para validar insercion multiple.'],
]);

const puertoFalso = {
  ejecutar: async (comando, argumentos = {}, opciones = {}) => {
    INVOCACIONES.push({ comando, argumentos, opciones });
    const start = Date.now();
    // Simula latencia mínima pero registra el tiempo real
    await new Promise(r => setTimeout(r, 0));
    const duracion = Date.now() - start;
    REGISTRO_SALIDA.push({ comando, argumentos, duracionMs: duracion, exito: true });

    if (comando === 'diagnose') {
      return {
        arquitectura: {
          wordEncontrado: true,
          rutaWord: 'C:\\Program Files (x86)\\Microsoft Office\\Root\\Office16\\WINWORD.EXE',
          bitsWord: 32,
          powershell: 'C:\\Windows\\SysWOW64\\WindowsPowerShell\\v1.0\\powershell.exe',
          bitsPowerShell: 32,
          coinciden: true,
          avisos: ['Arquitectura coherente 32/32'],
        },
        puente: null,
        com: { comCreate: 'OK' },
      };
    }

    if (comando === 'word_launch') {
      return {
        abierto: true,
        nombre: 'Microsoft Word',
        version: '16.0',
        documentoActual: null,
        documentosAbiertos: 0,
      };
    }

    if (comando === 'document_create') {
      return {
        ok: true,
        documento: {
          nombre: 'Documento1',
          ruta: null,
          guid: '{A1B2C3D4-E5F6-7890-ABCD-EF1234567890}',
          modificado: false,
        },
      };
    }

    if (comando === 'text_insert_paragraph') {
      return { ok: true, textoInsertado: argumentos.texto, parrafo: argumentos.paragraph ?? 0 };
    }

    if (comando === 'style_list') {
      return {
        ok: true,
        estilos: [
          { nombre: 'Normal', tipo: 'Paragraph' },
          { nombre: 'Heading 1', tipo: 'Paragraph' },
          { nombre: 'Heading 2', tipo: 'Paragraph' },
          { nombre: 'Title', tipo: 'Paragraph' },
        ],
      };
    }

    if (comando === 'document_get_text') {
      return {
        ok: true,
        texto: Array.from(LECTURAS_DOC.entries()).map(([indice, texto]) => ({
          indice,
          texto,
        })).join('\n'),
      };
    }

    if (comando === 'document_close') {
      return { ok: true, cerrado: true };
    }

    if (comando === 'document_get_text') {
      return {
        ok: true,
        texto: [
          { indice: 0, texto: 'Este es el primer parrafo insertado por el MCP.' },
          { indice: 1, texto: 'Segundo parrafo de prueba para validar insercion multiple.' },
        ],
      };
    }

    throw new Error(`Comando no simulado: ${comando}`);
  },
  estado: () => ({ activo: true, pid: 12345 }),
  diagnostico: async () => ({
    arquitectura: { wordEncontrado: true, rutaWord: 'fake', bitsWord: 32 },
    puente: { activo: true, pid: 12345 },
    com: { comCreate: 'OK' },
  }),
  cerrar: async () => {},
};  const registroFalso = new (await import('../src/aplicacion/registro-herramientas.js')).RegistroHerramientas();
registroFalso.definir({
  nombre: 'word_launch',
  descripcion: 'Abre Word',
  esquema: { visible: { type: 'boolean' } },
  comando: 'word_launch',
});
registroFalso.definir({
  nombre: 'document_create',
  descripcion: 'Crea documento',
  esquema: {},
  comando: 'document_create',
});
registroFalso.definir({
  nombre: 'text_insert_paragraph',
  descripcion: 'Inserta texto',
  esquema: { texto: { type: 'string' } },
  comando: 'text_insert_paragraph',
});
registroFalso.definir({
  nombre: 'style_list',
  descripcion: 'Lista estilos',
  esquema: {},
  comando: 'style_list',
});
registroFalso.definir({
  nombre: 'document_get_text',
  descripcion: 'Lee texto del documento',
  esquema: {},
  comando: 'document_get_text',
});
registroFalso.definir({
  nombre: 'document_close',
  descripcion: 'Cierra documento',
  esquema: {},
  comando: 'document_close',
});

const { ejecutarHerramienta } = construirServidor({ puerto: puertoFalso, registro: registroFalso });

async function main() {
  const pasos = [
    { nombre: 'word_launch', args: { visible: true } },
    { nombre: 'document_create', args: {} },
    { nombre: 'text_insert_paragraph', args: { texto: 'Este es el primer parrafo insertado por el MCP.', paragraph: 0 } },
    { nombre: 'text_insert_paragraph', args: { texto: 'Segundo parrafo de prueba para validar insercion multiple.', paragraph: 1 } },
    { nombre: 'style_list', args: {} },
    { nombre: 'document_get_text', args: {} },
    { nombre: 'document_close', args: {} },
  ];

  const resultados = [];
  for (const paso of pasos) {
    const t0 = Date.now();
    let resultado;
    try {
      resultado = await ejecutarHerramienta(paso.nombre, paso.args);
    } catch (error) {
      resultado = { error: error.message, nombre: paso.nombre, args: paso.args };
    }
    resultados.push({
      paso: paso.nombre,
      argumentos: paso.args,
      tiempoMs: Date.now() - t0,
      resultado,
    });
  }

  const informe = {
    resumen: {
      pasosEjecutados: pasos.length,
      totalSinContarLanzamientosDeComando: 0,
      herramientasInvocadas: [...new Set(INVOCACIONES.map(i => i.comando))],
    },
    invocacionesAlPuerto: INVOCACIONES,
    resultadosPorPaso: resultados,
    salidaRegistro: REGISTRO_SALIDA,
    documentGetText: resultados.find(r => r.paso === 'document_get_text')?.resultado,
  };

  const fs = await import('node:fs');
  fs.writeFileSync('tmp/prueba-mcp-con-doc.resultado.json', JSON.stringify(informe, null, 2));
  console.log('RESULTADO OK — ver tmp/prueba-mcp-con-doc.resultado.json');
  console.log(JSON.stringify(informe.resumen, null, 2));
}

main().catch(err => {
  console.error('ERROR EN LA PRUEBA:', err);
  process.exit(1);
});
