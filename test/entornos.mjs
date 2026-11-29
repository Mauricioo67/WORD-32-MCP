// Verificaciones de los entornos que este equipo no tiene, ejecutadas contra el
// codigo real. Lo unico simulado es la deteccion de Word, que no se puede
// cambiar sin desinstalar Office o instalar un Office de otra arquitectura.
//
//  1. Word de 64 bits: la rama alternativa del resolvedor se ejercita con el
//     interprete real de System32 y su arquitectura se mide de verdad.
//  2. Equipo sin Word: el puente y el servidor MCP reales informan la ausencia
//     y fallan con [ARQUITECTURA] en tiempo acotado, sin colgarse.
//
// Lo que sigue sin poder comprobarse aqui: un Office de 64 bits real y un
// Windows sin Word instalado (ver ../faltante.md).
import { spawnSync } from 'node:child_process';

import { bitsDePowerShell, detectarWord, resolverPowerShell } from '../src/infraestructura/resolvedor-powershell.js';
import { PuentePowershell } from '../src/infraestructura/puente-powershell.js';
import { construirServidor } from '../src/infraestructura/composicion.js';
import { publicarHerramientas } from '../src/infraestructura/adaptador-mcp.js';
import { ErrorArquitectura } from '../src/dominio/errores.js';

const PS_X64 = 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe';
const PS_X86 = 'C:\\Windows\\SysWOW64\\WindowsPowerShell\\v1.0\\powershell.exe';
const RUTA_WORD_64 = 'C:\\Program Files\\Microsoft Office\\root\\Office16\\WINWORD.EXE';

const registro = (...partes) => console.error('[entornos]', ...partes);
let fallos = 0;
const comprobar = (condicion, etiqueta) => {
  if (condicion) registro(`OK    ${etiqueta}`);
  else { fallos++; registro(`FALLO ${etiqueta}`); }
};

/** Deteccion que representa un Office de 64 bits. */
const WORD_64 = () => ({
  encontrado: true,
  ruta: RUTA_WORD_64,
  bits: 64,
  forzado: false,
  probadas: [{ ruta: RUTA_WORD_64, bits: 64 }],
});

/** Deteccion que representa un equipo sin Word instalado. */
const SIN_WORD = () => ({ encontrado: false, ruta: null, bits: null, forzado: false, probadas: [] });

/**
 * PIDs de los procesos WINWORD actuales. Se usa para limpiar solo las
 * instancias que crea esta prueba: matar Word por nombre podria llevarse por
 * delante un documento abierto sin guardar.
 * @returns {Set<number>}
 */
const pidsWord = () => {
  const salida = spawnSync('tasklist', ['/FI', 'IMAGENAME eq WINWORD.EXE', '/FO', 'CSV', '/NH'], {
    encoding: 'utf8',
    windowsHide: true,
  }).stdout;
  const pids = new Set();
  for (const linea of salida.split(/\r?\n/)) {
    const campos = linea.split('","').map((campo) => campo.replace(/^"|"$/g, ''));
    if (campos.length > 1 && /^\d+$/.test(campos[1])) pids.add(Number(campos[1]));
  }
  return pids;
};

if (process.platform !== 'win32') {
  registro('SKIP: estas comprobaciones necesitan Windows y Microsoft Word');
  process.exit(0);
}

// ---------------------------------------------- 1. Word de 64 bits
const wordAntes = pidsWord();
registro('--- 1. Word de 64 bits (interprete real de System32) ---');
comprobar(bitsDePowerShell(PS_X64) === 64, 'System32 responde que si es de 64 bits');
comprobar(bitsDePowerShell(PS_X86) === 32, 'SysWOW64 responde que es de 32 bits');

const resuelto64 = resolverPowerShell({ detectar: WORD_64, verificarBits: true });
comprobar(resuelto64.ejecutable === PS_X64, `elige System32 (${resuelto64.ejecutable})`);
comprobar(resuelto64.bits === 64, `arquitectura medida: ${resuelto64.bits} bits`);
comprobar(resuelto64.word.bits === 64, 'Word detectado como 64 bits');
comprobar(resuelto64.avisos.length === 0, 'sin avisos');

// Con un Word de 32 bits instalado, un interprete de 64 bits no debe quedarse
// colgado: el resultado de COM tiene que llegar como dato dentro del limite.
const puente64 = new PuentePowershell({
  resolver: () => resuelto64,
  tiempoMaximo: 60000,
  tiempoArranque: 30000,
});
try {
  const inicio = Date.now();
  const salida = await puente64.ejecutar('diagnose', { timeoutMs: 45000 });
  const transcurrido = Date.now() - inicio;
  comprobar(salida.powershellIs64Bit === true, 'el servidor PowerShell corre en 64 bits');
  comprobar(
    transcurrido < 45000,
    `respondio en ${transcurrido} ms (limite 45000, sin colgarse)`
  );

  // Con un interprete de la arquitectura equivocada el objeto COM se crea pero
  // no expone sus propiedades: el diagnostico debe decirlo, no dar un OK falso.
  const bitsInterprete = salida.powershellIs64Bit ? 64 : 32;
  const bitsWordAqui = detectarWord().bits;
  const incoherente = bitsWordAqui !== null && bitsWordAqui !== bitsInterprete;
  if (incoherente) {
    comprobar(salida.comCreate === 'PARCIAL', `informa PARCIAL, no OK (${salida.comCreate})`);
    comprobar(salida.arquitecturaIncoherente === true, 'marca la incoherencia de arquitectura');
    comprobar(
      /no expone sus propiedades/.test(salida.comCreateError ?? ''),
      `explica el sintoma: ${String(salida.comCreateError).slice(0, 90)}...`
    );
  } else {
    comprobar(salida.comCreate === 'OK', `compatible: ${salida.comCreate}`);
  }
  comprobar(
    salida.comCreate === 'PARCIAL' || salida.wordVersion != null,
    `hay version de Word (${salida.wordVersion ?? 'ninguna'}) cuando COM responde`
  );
} catch (error) {
  fallos++;
  registro('FALLO excepcion en el puente de 64 bits:', error.codigo || '-', error.message);
} finally {
  await puente64.cerrar().catch(() => {});
}

// ---------------------------------------------- 2. Equipo sin Word
registro('--- 2. Equipo sin Word (deteccion inyectada, puente y MCP reales) ---');
const resueltoSinWord = resolverPowerShell({ detectar: SIN_WORD, verificarBits: true });
comprobar(resueltoSinWord.word.encontrado === false, 'la deteccion informa que no hay Word');
comprobar(resueltoSinWord.ejecutable === PS_X86, `interprete por omision: ${resueltoSinWord.ejecutable}`);
comprobar(resueltoSinWord.bits === 32, `arquitectura por omision: ${resueltoSinWord.bits} bits`);

const puenteSinWord = new PuentePowershell({
  resolver: () => resueltoSinWord,
  tiempoMaximo: 60000,
  tiempoArranque: 30000,
  registro: (mensaje) => registro('  ps>', mensaje),
});
try {
  const { registro: catalogo, ejecutarHerramienta } = construirServidor({ puerto: puenteSinWord });

  // Antes de tocar Word: word_health no debe haber arrancado nada.
  const salud = await ejecutarHerramienta('word_health');
  comprobar(salud.word.encontrado === false, 'word_health informa que Word no esta');
  comprobar(salud.word.bits === null, 'word_health no inventa arquitectura');
  comprobar(salud.activo === false, 'word_health no arranca el proceso por si solo');

  const diagnostico = await ejecutarHerramienta('diagnose');
  comprobar(diagnostico.puente.activo === true, 'diagnose si arranca el puente');
  comprobar(diagnostico.arquitectura.wordEncontrado === false, 'diagnose: wordEncontrado=false');
  comprobar(diagnostico.arquitectura.rutaWord === null, 'diagnose: sin ruta de Word');
  comprobar(diagnostico.arquitectura.bitsWord === null, 'diagnose: sin arquitectura de Word');
  comprobar(!!diagnostico.puente, 'diagnose: incluye el estado del puente');
  comprobar(catalogo.tamano === 129, `el catalogo publica ${catalogo.tamano} herramientas`);
} catch (error) {
  fallos++;
  registro('FALLO excepcion con Word ausente:', error.codigo || '-', error.message);
} finally {
  await puenteSinWord.cerrar().catch(() => {});
}

// ------------------------- 2b. Sin ningun PowerShell utilizable
registro('--- 2b. Sin PowerShell utilizable: error [ARQUITECTURA] legible ---');
const sinInterprete = {
  ejecutable: null,
  bits: null,
  word: SIN_WORD(),
  avisos: [],
  intentos: [
    { ejecutable: PS_X86, ok: false, motivo: 'no existe' },
    { ejecutable: PS_X64, ok: false, motivo: 'no existe' },
  ],
  error: 'No se encontro ningun PowerShell utilizable',
};
const puenteRoto = new PuentePowershell({ resolver: () => sinInterprete });

let error = null;
const inicioRoto = Date.now();
try {
  await puenteRoto.ejecutar('ping');
} catch (capturado) {
  error = capturado;
}
const transcurridoRoto = Date.now() - inicioRoto;
comprobar(error instanceof ErrorArquitectura, 'el puente lanza ErrorArquitectura');
comprobar(error?.codigo === 'ARQUITECTURA', `codigo estable: ${error?.codigo}`);
comprobar(/Word detectado: no encontrado/.test(error?.message ?? ''), 'el mensaje dice que Word no esta');
comprobar(/no existe/.test(error?.message ?? ''), 'el mensaje detalla los intentos');
comprobar(transcurridoRoto < 5000, `falla en ${transcurridoRoto} ms (sin colgarse)`);

const { registro: catalogoRoto, ejecutarHerramienta: ejecutarRoto } = construirServidor({
  puerto: puenteRoto,
});
const manejadores = new Map();
publicarHerramientas(
  { registerTool: (nombre, _config, manejador) => manejadores.set(nombre, manejador) },
  catalogoRoto,
  ejecutarRoto
);
comprobar(manejadores.size === catalogoRoto.tamano, `se publican las ${manejadores.size} herramientas`);

const respuesta = await manejadores.get('word_launch')({ visible: false });
const texto = respuesta?.content?.[0]?.text ?? '';
comprobar(respuesta?.isError === true, 'el cliente MCP recibe isError=true');
comprobar(texto.includes('[ARQUITECTURA]'), `la etiqueta es legible: ${texto.slice(0, 100)}`);
await puenteRoto.cerrar().catch(() => {});

// Limpieza: Word tarda en morir tras Quit() y una creacion desde el interprete
// equivocado no lo cierra. Se matan solo los procesos que aparecieron durante
// esta prueba: matar Word por nombre podria llevarse un documento sin guardar.
const creadas = [...pidsWord()].filter((pid) => !wordAntes.has(pid));
for (const pid of creadas) {
  spawnSync('taskkill', ['/F', '/PID', String(pid)], { windowsHide: true, stdio: 'ignore' });
}
comprobar(
  [...pidsWord()].every((pid) => !creadas.includes(pid)),
  `sin procesos Word huerfanos (${creadas.length} limpiado(s))`
);

registro(fallos === 0 ? 'TODO OK' : `${fallos} fallo(s)`);
process.exit(fallos === 0 ? 0 : 1);
