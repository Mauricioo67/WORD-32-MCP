import { PuentePowershell } from '../src/infraestructura/puente-powershell.js';

const puente = new PuentePowershell({ registro: () => {} });
const pasos = [];
const comprobar = (cond, msg) => {
  pasos.push(`${cond ? 'OK ' : 'FALLA '} - ${msg}`);
  if (!cond) process.exitCode = 1;
};

try {
  await puente.ejecutar('launch', { visible: false });
  await puente.ejecutar('document_create', {});
  await puente.ejecutar('text_insert', { text: 'Documento sin guardar para probar word_quit.' });

  let rechazado = null;
  try { await puente.ejecutar('quit', {}); } catch (e) { rechazado = e; }
  comprobar(rechazado !== null, 'quit sin decisiones y con cambios sin guardar RECHAZA');
  comprobar(/Documento\d/i.test(rechazado?.message ?? ''), `avisa el documento: ${rechazado?.message?.slice(0, 120)}`);
  comprobar(/save=true|forzar=true/.test(rechazado?.message ?? ''), 'explica las dos salidas');

  await puente.ejecutar('quit', { forzar: true });
  comprobar(true, 'quit con forzar=true cierra');
  const tras = await puente.estado();
  comprobar(tras.activo, 'el puente sigue vivo tras cerrar Word');
} catch (e) {
  comprobar(false, `inesperado: ${e.message}`);
} finally {
  process.exitCode === 1 ? await puente.cerrar().catch(() => {}) : null;
  console.log(pasos.join('\n'));
}
