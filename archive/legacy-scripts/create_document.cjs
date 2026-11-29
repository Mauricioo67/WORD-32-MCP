const { WordBridge } = require('./src/bridge.js');

const bridge = new WordBridge();

// Start the PowerShell bridge
bridge.start()
  .then(() => {
    console.log('✅ Puente PowerShell iniciado correctamente');
    console.log('📋 Proceso child creado, PID pending...');
    
    // Try to open the document file
    return bridge.call('document_open', { 
      path: 'c:\\Users\\HP\\Downloads\\electica3\\programa_vertex_completo.txt' 
    });
  })
  .then(data => {
    console.log('📄 Documento abierto exitosamente');
    console.log('📊 Datos del documento:', data ? 'Sí' : 'No');
    
    // Try to apply a basic style (heading)
    return bridge.call('style_apply', { 
      style: 'Heading 1', 
      text: 'TEST: Documento creado por MCP Word Bridge' 
    });
  })
  .then(data => {
    console.log('✏️ Estilo aplicado correctamente');
    
    // Save the document as .docx
    return bridge.call('document_save', { 
      path: 'c:\\Users\\HP\\Downloads\\electica3\\programa_vertex_generado.docx' 
    });
  })
  .then(data => {
    console.log('💾 Documento guardado como .docx');
    console.log('✅ ÉXITO: archivo programa_vertex_generado.docx creado en:', data);
    bridge.close();
  })
  .catch(err => {
    console.error('❌ Error en la operación MCP Word:');
    console.error('   - Mensaje:', err.message);
    console.error('   - Código:', err.code);
    if (err.message && err.message.includes('143')) {
      console.error('');
      console.error('🔧 Diagnóstico técnico:');
      console.error('   El proceso PowerShell terminó con código 143');
      console.error('   Causa: Word COM no disponible (problema 32-bit vs 64-bit)');
      console.error('   Word está instalado en 32 bits (Program Files x86)');
      console.error('   PowerShell de 64 bits no puede cargar la librería de tipos de Word');
    }
    try { bridge.close(); } catch(e) {}
  });