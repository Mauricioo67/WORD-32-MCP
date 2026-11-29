// Diagnostico de entorno: arquitectura de Word/PowerShell y prueba real de COM.
// Uso: npm run diagnose
import { resolverPowerShell, bitsDePowerShell } from '../src/infraestructura/resolvedor-powershell.js';
import { PuentePowershell } from '../src/infraestructura/puente-powershell.js';

const linea = (etiqueta, valor) => console.log(`${etiqueta.padEnd(24)} ${valor}`);

console.log('\n== Arquitectura ==');
const resuelto = resolverPowerShell({ verificarBits: false });
linea('Word detectado', resuelto.word?.encontrado ? resuelto.word.ruta : 'NO ENCONTRADO');
linea('Word (cabecera PE)', resuelto.word?.bits ? `${resuelto.word.bits} bits` : 'desconocido');
linea('PowerShell elegido', resuelto.ejecutable ?? 'ninguno');
linea('PowerShell (real)', resuelto.bits === null ? 'sin verificar' : `${resuelto.bits} bits`);
linea(
  'Coinciden',
  resuelto.word?.bits && resuelto.bits
    ? resuelto.word.bits === resuelto.bits ? 'SI' : 'NO'
    : 'sin datos'
);
for (const aviso of resuelto.avisos ?? []) linea('aviso', aviso);
if (resuelto.error) linea('error', resuelto.error);

const alternativa = resuelto.ejecutable?.includes('SysWOW64')
  ? 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe'
  : 'C:\\Windows\\SysWOW64\\WindowsPowerShell\\v1.0\\powershell.exe';
const bitsAlternativa = bitsDePowerShell(alternativa);
if (bitsAlternativa !== null) {
  const veredicto = bitsAlternativa === resuelto.word?.bits ? 'tambien compatible' : 'incompatible con Word';
  linea('Otro PowerShell', `${bitsAlternativa} bits (${veredicto})`);
}

console.log('\n== COM ==');
const puerto = new PuentePowershell({ tiempoMaximo: 45000 });
try {
  await puerto.asegurarArranque();
  const estado = puerto.estado();
  linea('Proceso del puente', estado.activo ? `vivo (pid ${estado.pid})` : 'detenido');

  const diagnostico = await puerto.ejecutar('diagnose');
  const creacion =
    diagnostico.comCreate === 'OK'
      ? 'OK'
      : diagnostico.comCreate === 'PARCIAL'
        ? 'PARCIAL (el objeto existe pero Word no responde)'
        : `ERROR${diagnostico.comCreateHResult ? ` (${diagnostico.comCreateHResult})` : ''}`;
  linea('Crear Word.Application', creacion);
  if (diagnostico.comCreateError) linea('detalle', String(diagnostico.comCreateError).slice(0, 300));
  if (diagnostico.arquitecturaIncoherente) linea('incoherencia', 'interprete y Word son de arquitecturas distintas');
  linea('Version de Word', diagnostico.wordVersion ?? '-');
  linea('PowerShell 64 bits', diagnostico.powershellIs64Bit === true ? 'si (incorrecto para Word 32)' : 'no');
  linea('WINWORD en ejecucion', diagnostico.wordRunning ? `${diagnostico.wordProcessCount} proceso(s)` : 'no');
} catch (error) {
  linea('FALLO', error.message);
  process.exitCode = 1;
} finally {
  await puerto.cerrar().catch(() => {});
}
console.log('');
