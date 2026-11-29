// Sonda: que logra realmente un PowerShell de 64 bits con el Word de 32 bits
// instalado aqui. Solo lectura y creacion/cierre de un documento en blanco.
import { resolverPowerShell } from '../src/infraestructura/resolvedor-powershell.js';
import { PuentePowershell } from '../src/infraestructura/puente-powershell.js';

const PS_X64 = 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe';
const RUTA_WORD_64 = 'C:\\Program Files\\Microsoft Office\\root\\Office16\\WINWORD.EXE';

const resuelto = resolverPowerShell({
  detectar: () => ({ encontrado: true, ruta: RUTA_WORD_64, bits: 64, forzado: false }),
  verificarBits: true,
});
console.log('interprete elegido:', resuelto.ejecutable, '->', resuelto.bits, 'bits');

const puente = new PuentePowershell({ resolver: () => resuelto, tiempoMaximo: 60000, tiempoArranque: 30000 });
try {
  const diag = await puente.ejecutar('diagnose', { timeoutMs: 45000 });
  console.log('diagnose completo:', JSON.stringify(diag, null, 2));

  const launch = await puente.ejecutar('launch', { visible: false });
  console.log('launch:', JSON.stringify(launch));

  const doc = await puente.ejecutar('document_create');
  console.log('document_create:', JSON.stringify(doc));

  const escritura = await puente.ejecutar('text_insert_paragraph', { text: 'prueba 64 bits' });
  console.log('text_insert_paragraph:', JSON.stringify(escritura));

  const estilos = await puente.ejecutar('style_list', { timeoutMs: 60000 });
  console.log('style_list estilos:', estilos?.count);

  await puente.ejecutar('document_close', { save: false }).catch((e) => console.log('close:', e.message));
  await puente.ejecutar('quit').catch((e) => console.log('quit:', e.message));
} catch (error) {
  console.log('ERROR:', error.codigo || '-', error.message);
} finally {
  await puente.cerrar().catch(() => {});
  console.log('FIN');
}
