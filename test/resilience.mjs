// Pruebas de resiliencia del puente: diagnostico, muerte del proceso y recuperacion.
import { spawnSync } from 'node:child_process';

import { PuentePowershell } from '../src/infraestructura/puente-powershell.js';

const registro = (...partes) => console.error('[test]', ...partes);
let fallos = 0;
const comprobar = (condicion, etiqueta) => {
  if (condicion) registro(`OK   ${etiqueta}`);
  else { fallos++; registro(`FALLO ${etiqueta}`); }
};

const puerto = new PuentePowershell({ tiempoMaximo: 90000, tiempoArranque: 45000 });

try {
  await puerto.asegurarArranque();
  const estado = puerto.estado();
  comprobar(estado.activo, `proceso vivo (pid ${estado.pid})`);
  comprobar(estado.bitsPowerShell === 32, `PowerShell de ${estado.bitsPowerShell} bits`);
  comprobar(estado.word?.bits === 32, `Word de ${estado.word?.bits} bits`);
  comprobar(estado.bitsPowerShell === estado.word?.bits, 'arquitectura coincide con Word');

  const diagnostico = await puerto.ejecutar('diagnose');
  registro('diagnose.comCreate =', diagnostico.comCreate, '| version =', diagnostico.wordVersion);
  comprobar(diagnostico.comCreate === 'OK', 'COM crea Word.Application');
  comprobar(diagnostico.powershellIs64Bit === false, 'diagnostico corre en 32 bits');

  // Matar el proceso a proposito y comprobar que la siguiente llamada se recupera.
  const pidAnterior = puerto.estado().pid;
  spawnSync('taskkill', ['/F', '/PID', String(pidAnterior)], { windowsHide: true, stdio: 'ignore' });
  await new Promise((seguir) => setTimeout(seguir, 800));

  const ping = await puerto.ejecutar('ping');
  comprobar(ping.pong === true, 'se recupera tras la muerte del proceso');
  comprobar(puerto.estado().pid !== pidAnterior, `nuevo pid ${puerto.estado().pid}`);

  const lanzado = await puerto.ejecutar('launch', { visible: false });
  comprobar(lanzado.version === '16.0', `Word responde (v${lanzado.version})`);

  await puerto.ejecutar('quit');
} catch (error) {
  fallos++;
  registro('EXCEPCION:', error.codigo || '-', error.message);
} finally {
  await puerto.cerrar().catch(() => {});
}

registro(fallos === 0 ? 'TODO OK' : `${fallos} fallo(s)`);
process.exit(fallos === 0 ? 0 : 1);
