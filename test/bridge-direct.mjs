// Prueba directa del puente: arranque, Word, documento, estilos y cierre.
import { PuentePowershell } from '../src/infraestructura/puente-powershell.js';

const registro = (...partes) => console.error('[test]', ...partes);

const puerto = new PuentePowershell({ tiempoMaximo: 120000 });

try {
  await puerto.asegurarArranque();
  registro('puente iniciado, pid=', puerto.estado().pid);

  registro('ping ->', await puerto.ejecutar('ping'));

  const lanzado = await puerto.ejecutar('launch', { visible: false });
  registro('launch ->', JSON.stringify(lanzado));

  registro('document_create ->', JSON.stringify(await puerto.ejecutar('document_create')));

  await puerto.ejecutar('text_insert_paragraph', { text: 'Prueba del puente MCP Word' });

  const estilos = await puerto.ejecutar('style_list');
  registro('estilos disponibles ->', estilos.count ?? estilos.styles?.length);

  const info = await puerto.ejecutar('document_info');
  registro('document_info ->', JSON.stringify(info));

  await puerto.ejecutar('document_close', { save: false });
  await puerto.ejecutar('quit');
  registro('OK: todo el flujo funciono');
} catch (error) {
  registro('FALLO:', error.message);
  process.exitCode = 1;
} finally {
  await puerto.cerrar().catch(() => {});
}
