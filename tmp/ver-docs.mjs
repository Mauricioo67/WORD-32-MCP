import { PuentePowershell } from '../src/infraestructura/puente-powershell.js';
const puente = new PuentePowershell({ registro: () => {} });
try {
  const docs = await puente.ejecutar('document_list', {});
  console.log('documentos:', JSON.stringify(docs));
  console.log('quit:', JSON.stringify(await puente.ejecutar('quit', {})));
} finally {
  await puente.cerrar().catch(() => {});
}
