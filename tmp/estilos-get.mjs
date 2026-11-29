import { PuentePowershell } from '../src/infraestructura/puente-powershell.js';
const DOC='C:\\Users\\HP\\Downloads\\desarrollo2\\Modelado_UML_y_Diseño_SanMagno.docx';
const p=new PuentePowershell({tiempoMaximo:120000,registro:m=>console.log('[ps]',m)});
await p.ejecutar('document_open',{path:DOC},{tiempoMaximo:120000});
for (const s of ['Título 1','Título 2','Normal']) {
  try { console.log(s, JSON.stringify(await p.ejecutar('style_get',{style:s}))); } catch(e){ console.log(s,'ERR',e.message); }
}
await p.cerrar();
