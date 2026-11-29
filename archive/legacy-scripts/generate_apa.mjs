import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
const delay = ms => new Promise(r => setTimeout(r, ms));
let cc = 0;
async function call(tool, args = {}, client) {
  cc++;
  const res = await client.callTool({ name: tool, arguments: args });
  const text = res.content?.[0]?.text || '';
  if (res.isError) throw new Error(text);
  try { return JSON.parse(text); } catch { return text; }
}

async function para(c, text, style) {
  if (style) { await call('style_apply', { style }, c); await delay(80); }
  await call('text_insert_paragraph', { text }, c);
  await delay(40);
}

async function makeTable(c, headers, rows) {
  await call('table_insert', { rows: rows.length + 1, cols: headers.length }, c);
  await delay(200);
  for (let j = 0; j < headers.length; j++) {
    await call('table_set_cell', { row: 1, col: j + 1, text: headers[j] }, c);
    await call('cell_format', { row: 1, col: j + 1, backgroundColor: '#2E4057', bold: true }, c);
    await delay(30);
  }
  for (let i = 0; i < rows.length; i++) {
    for (let j = 0; j < rows[i].length; j++) {
      await call('table_set_cell', { row: i + 2, col: j + 1, text: rows[i][j] }, c);
      if (i % 2 === 0) await call('cell_format', { row: i + 2, col: j + 1, backgroundColor: '#F0F4F8' }, c);
      await delay(20);
    }
  }
  await call('selection_move', { direction: 'end', unit: 'line' }, c);
  await delay(100);
  await call('text_insert_paragraph', { text: '' }, c);
  await delay(100);
}

async function interviewTable(c, title, data) {
  await para(c, title, 'Heading 2');
  await makeTable(c, ['Pregunta', 'Respuesta', 'Interpretacion', 'Hallazgo'], data);
}

async function main() {
  console.log('Conectando al servidor Word MCP...');
  const transport = new StdioClientTransport({ command: 'node', args: ['src/server.js'] });
  const client = new Client({ name: 'gen-apa', version: '1.0.0' });
  await client.connect(transport);
  console.log('Conectado!\n');

  // Close current document without saving
  try {
    await call('document_close', { save: false }, client);
    await delay(500);
  } catch (e) {}

  await call('word_launch', { visible: true }, client);
  await delay(2000);
  await call('document_create', {}, client);
  await delay(500);

  // APA 7 BASE FORMATTING
  console.log('Configurando APA 7 base...');
  await call('selection_select_all', {}, client);
  await delay(200);
  await call('selection_font', { name: 'Times New Roman', size: 12 }, client);
  await delay(200);
  await call('selection_paragraph', { lineSpacing: 'double', spaceBefore: 0, spaceAfter: 0, alignment: 'left' }, client);
  await delay(200);
  await call('page_setup', { orientation: 'portrait', marginTop: 72, marginBottom: 72, marginLeft: 72, marginRight: 72 }, client);
  await delay(200);

  // Modify styles to APA 7
  console.log('Modificando estilos...');
  const apa = { name: 'Times New Roman', size: 12 };
  const bold = { ...apa, bold: true };
  const italic = { ...apa, italic: true };
  const boldItalic = { ...apa, bold: true, italic: true };
  const styles = [
    ['Normal', apa, { alignment: 'left', lineSpacing: 'double', spaceBefore: 0, spaceAfter: 0 }],
    ['Heading 1', bold, { alignment: 'left', lineSpacing: 'double', spaceBefore: 24, spaceAfter: 12 }],
    ['Heading 2', bold, { alignment: 'left', lineSpacing: 'double', spaceBefore: 12, spaceAfter: 6 }],
    ['Heading 3', boldItalic, { alignment: 'left', lineSpacing: 'double', spaceBefore: 12, spaceAfter: 6 }],
    ['Title', bold, { alignment: 'center', lineSpacing: 'double', spaceBefore: 0, spaceAfter: 0 }],
    ['Subtitle', apa, { alignment: 'center', lineSpacing: 'double', spaceBefore: 0, spaceAfter: 0 }],
  ];
  for (const [name, font, para] of styles) {
    try { await call('style_modify', { style: name, font, paragraph: para }, client); await delay(800); } catch (e) {}
  }

  // PORTADA
  console.log('Portada...');
  for (let i = 0; i < 6; i++) { await call('text_insert_paragraph', { text: '' }, client); await delay(20); }
  await call('style_apply', { style: 'Title' }, client); await delay(80);
  await call('text_insert_paragraph', { text: 'Proyecto Socioformativo de Intervencion Organizacional: Maracuya Coffee' }, client);
  await delay(30);
  await call('style_apply', { style: 'Normal' }, client); await delay(80);
  await call('text_insert_paragraph', { text: '' }, client); await delay(20);
  for (const a of ['Ariana Esther Aliaga Nina','Johny Mauricio Mita Gutierrez','Jose Manuel Callecusi Guarachi','Kevin Arevalo Suarez','Luis Fernando Avendano Ortega','Pablo Sanchez']) {
    await call('text_insert_paragraph', { text: a }, client); await delay(30);
  }
  await call('text_insert_paragraph', { text: '' }, client); await delay(20);
  await call('selection_font', { italic: true }, client); await delay(50);
  await call('text_insert_paragraph', { text: 'Materia: Liderazgo y Dinamica de Grupos' }, client); await delay(30);
  await call('text_insert_paragraph', { text: 'Docente: Lic. Diego Andres Enriquez Contreras' }, client); await delay(30);
  await call('selection_font', { italic: false }, client); await delay(50);
  await call('text_insert_paragraph', { text: '' }, client); await delay(20);
  await call('text_insert_paragraph', { text: 'Santa Cruz - Bolivia' }, client); await delay(30);
  await call('text_insert_paragraph', { text: 'Agosto 2026' }, client); await delay(30);
  await call('insert_page_break', {}, client); await delay(100);

  // ODS
  console.log('ODS...');
  await para(client, 'Alineacion con los ODS y Ejes Transversales', 'Heading 1');
  await para(client, 'Esta actividad se alinea con el ODS 3 (Salud y Bienestar), ODS 4 (Educacion de Calidad) y ODS 11 (Ciudades y Comunidades Sostenibles).');
  await para(client, 'Integra los ejes transversales de tecnologias emergentes, investigacion y pensamiento critico, y sostenibilidad.');
  await call('insert_page_break', {}, client); await delay(100);

  // INDICE
  console.log('Indice...');
  await para(client, 'Indice', 'Heading 1');
  await call('toc_insert', { position: 'cursor', upperLevel: 3, lowerLevel: 1 }, client);
  await delay(200);
  await call('insert_page_break', {}, client); await delay(100);

  // INTRODUCCION
  console.log('Introduccion...');
  await para(client, 'Introduccion', 'Heading 1');
  await para(client, 'La presente investigacion corresponde al Proyecto Socioformativo de Intervencion Organizacional de la asignatura Liderazgo y Dinamica de Grupos. El proyecto se desarrollo en la cafeteria Maracuya Coffee, ubicada en El Torno, Santa Cruz de la Sierra, Bolivia.');
  await para(client, 'Durante la Actividad 3 se identifico una situacion relacionada con la comunicacion y coordinacion del equipo durante los momentos de mayor demanda.');
  await para(client, 'Se disenaron actividades de intervencion orientadas a fortalecer la comunicacion interna, mejorar la coordinacion y promover un liderazgo participativo.');

  // OBJETIVOS
  console.log('Objetivos...');
  await para(client, 'Objetivo General', 'Heading 1');
  await para(client, 'Fortalecer el liderazgo y la comunicacion interna en Maracuya Coffee, mediante un diagnostico organizacional y la aplicacion de actividades de intervencion.');
  await para(client, 'Objetivos Especificos', 'Heading 2');
  await para(client, '1. Diagnosticar fortalezas y dificultades mediante entrevistas y encuesta.');
  await para(client, '2. Disenar actividades de intervencion para comunicacion y liderazgo participativo.');
  await para(client, '3. Aplicar y reflexionar sobre las acciones realizadas.');

  // CONTEXTO
  console.log('Contexto...');
  await para(client, 'Descripcion del Contexto Organizacional', 'Heading 1');
  await para(client, 'Informacion de la Empresa', 'Heading 2');
  await makeTable(client, ['Aspecto', 'Descripcion'], [
    ['Empresa', 'Maracuya Coffee'], ['Ubicacion', 'El Torno, Santa Cruz, Bolivia'],
    ['Tipo', 'Pequena empresa'], ['Actividad', 'Servicio de cafeteria'],
    ['Trabajadores', '5 empleados'], ['Area', 'Atencion, preparacion, caja, coordinacion']
  ]);
  await para(client, 'Maracuya Coffee tiene una estructura sencilla con flexibilidad en la distribucion de funciones.');
  await makeTable(client, ['Cargo', 'Funciones'], [
    ['Jefe/Administrador', 'Organiza, coordina y supervisa'], ['Barista', 'Preparacion de bebidas'],
    ['Cocinero(a)', 'Preparacion de alimentos'], ['Cajero(a)', 'Recepcion y cobros'],
    ['Auxiliar', 'Entrega, limpieza y apoyo']
  ]);

  // SITUACION
  console.log('Situacion...');
  await para(client, 'Situacion Problematica', 'Heading 1');
  await para(client, 'Existian dificultades de comunicacion y coordinacion durante alta demanda.');
  await makeTable(client, ['Elemento', 'Descripcion', 'Evidencia'], [
    ['Causa 1', 'Falta de canales claros', 'No sabian a quien acudir'],
    ['Causa 2', 'Ausencia de lider coordinador', 'No habia quien dirigiera'],
    ['Efecto 1', 'Confusion en tareas', 'Pedidos duplicados'],
    ['Efecto 2', 'Insatisfaccion del cliente', 'Quejas por demora']
  ]);

  // MARCO TEORICO
  console.log('Marco Teorico...');
  await para(client, 'Marco Teorico', 'Heading 1');
  await para(client, 'El liderazgo se define como la capacidad de influir y guiar hacia objetivos (Robbins y Judge, 2018).');
  await para(client, 'La comunicacion es clara, oportuna y bidireccional (Chiavenato, 2017).');
  await para(client, 'El trabajo en equipo implica coordinacion y complementacion de habilidades (Katzenbach y Smith, 2015).');
  await para(client, 'La cohesion refleja compromiso, satisfaccion y productividad (Robbins y Judge, 2018).');
  await para(client, 'El clima organizacional influye en percepcion y comportamiento (Chiavenato, 2017).');
  await para(client, 'Las dinamicas de grupo fortalecen habilidades sociales y confianza (Mucchielli, 2006).');

  // METODOLOGIA
  console.log('Metodologia...');
  await para(client, 'Metodologia', 'Heading 1');
  await para(client, 'Cuatro fases: diagnostico, diseno, aplicacion y reflexion.');
  await makeTable(client, ['Fase', 'Descripcion', 'Instrumento'], [
    ['Diagnostico', 'Identificar fortalezas', 'Entrevistas y encuesta'],
    ['Diseno', 'Planificar intervencion', 'Matriz de actividades'],
    ['Aplicacion', '5 actividades vivenciales', 'Dinamicas de grupo'],
    ['Reflexion', 'Evaluar resultados', 'Comparacion antes-despues']
  ]);

  // INSTRUMENTOS
  console.log('Instrumentos...');
  await para(client, 'Instrumentos de Recoleccion de Datos', 'Heading 1');
  await para(client, 'Entrevista semiestructurada a tres informantes clave.');
  await para(client, 'Encuesta Likert (1-5) via Google Forms a 5 trabajadores.');
  await para(client, 'URL: https://docs.google.com/forms/d/e/1FAIpQLSfi_Aamk5GNQWDXuMTgLue5ZN8adQ3-zf4NQ4vgBQFw1grMLw/viewform');
  await para(client, 'Preguntas del Formulario', 'Heading 2');
  await makeTable(client, ['N.', 'Pregunta'], [
    ['1', 'El equipo se comunica clara y efectivamente?'],
    ['2', 'Distribucion clara de tareas en alta demanda?'],
    ['3', 'El jefe escucha las opiniones del equipo?'],
    ['4', 'Se apoyan mutuamente en dificultades?'],
    ['5', 'Se siente parte importante del equipo?'],
    ['6', 'Mecanismos claros para reportar problemas?'],
    ['7', 'Se respeta el trabajo de los demas?']
  ]);

  // ENTREVISTAS
  console.log('Entrevistas...');
  await para(client, 'Entrevistas', 'Heading 1');
  await para(client, 'Entrevistas semiestructuradas a tres miembros clave.');
  await interviewTable(client, 'Entrevista al Jefe / Administrador', [
    ['Comunicacion?', 'Malentendidos cuando hay muchos clientes', 'Deterioro bajo presion', 'Falta protocolos'],
    ['Quien coordina en pico?', 'Yo trato, pero no alcanzo', 'Liderazgo centralizado', 'Necesidad delegar'],
    ['Motivacion?', 'Recuerdo que somos equipo', 'Informales', 'Falta formales'],
    ['Conflictos?', 'Hablo con cada uno por separado', 'Enfoque individual', 'Mediacion grupal'],
    ['Fortalezas?', 'Comprometidos y honestos', 'Capital humano', 'Honestidad'],
    ['Dificultades?', 'No se avisan de problemas', 'Retencion info', 'Espacio seguro'],
    ['Cambios?', 'Si, pero no se sostienen', 'Falta seguimiento', 'Seguimiento'],
    ['Que espera?', 'Mejore forma de trabajar', 'Positivas', 'Receptividad']
  ]);
  await interviewTable(client, 'Entrevista al Encargado / Barista Principal', [
    ['Comunicacion?', 'Depende del dia', 'Inconsistencia', 'Factores externos'],
    ['Tareas distribuidas?', 'Uno hace cosas ajenas', 'Ambiguedad', 'Protocolo'],
    ['Liderazgo?', 'Bueno pero se agobia', 'Sobrecarga', 'Delegar mas'],
    ['Mejoria?', 'Avise antes de problemas', 'Proactividad', 'Falta anticipacion'],
    ['Apoyo?', 'Si, mayoria de veces', 'Excepciones', 'Cohesion parcial'],
    ['Conflictos?', 'Malentendidos', 'Falta comunicacion', 'Previene'],
    ['Sugerencias?', 'Hablar mas abiertamente', 'Espacio dialogo', 'Psicologico'],
    ['Actividad?', 'Buena idea', 'Positivo', 'Aceptacion']
  ]);
  await interviewTable(client, 'Entrevista al Trabajador Antiguo', [
    ['Tiempo aqui?', 'Mas de dos anios', 'Experiencia', 'Perspectiva historica'],
    ['Cambios?', 'Eramos mas unidos', 'Deterioro', 'Reconstruir'],
    ['Comunicacion?', 'Cada uno va por su lado', 'Individualismo', 'Sentido equipo'],
    ['Problemas?', 'Duplicamos o nos olvidamos', 'Cronicos', 'Solucion estructural'],
    ['Jefe escucha?', 'Si, pero ocupado', 'Acceso limitado', 'Accesible limitado'],
    ['Motivacion?', 'Companeros y ambiente', 'Factor humano', 'Capital relacional'],
    ['Cambiaria?', 'Organizarnos mejor', 'Organizacion', 'Gestion demanda'],
    ['Futuro?', 'Seguir mejorando', 'Optimismo', 'Voluntad cambio']
  ]);

  // RESULTADOS
  console.log('Resultados...');
  await para(client, 'Resultados del Formulario de Google Forms', 'Heading 1');
  await para(client, 'Escala Likert de 1 (Nunca) a 5 (Siempre).');
  await makeTable(client, ['Item', 'Pregunta', 'Promedio', 'Frecuencia', 'Porc.', 'Nivel'], [
    ['1', 'Comunicacion clara', '3.4', 'A veces (3)', '40%', 'Moderado'],
    ['2', 'Distribucion tareas', '2.6', 'Casi nunca (2)', '40%', 'Bajo'],
    ['3', 'Jefe escucha', '4.0', 'Siempre (5)', '40%', 'Alto'],
    ['4', 'Apoyo mutuo', '2.6', 'Casi nunca (2)', '40%', 'Bajo'],
    ['5', 'Sentirse parte', '3.8', 'Casi siempre (4)', '40%', 'Mod alto'],
    ['6', 'Mecanismos reporte', '3.2', 'A veces (3)', '40%', 'Moderado'],
    ['7', 'Respeto', '4.6', 'Siempre (5)', '60%', 'Muy alto']
  ]);
  await call('selection_font', { bold: true }, client); await delay(50);
  await call('text_insert_paragraph', { text: 'PROMEDIO GENERAL: 3.46' }, client); await delay(30);
  await call('selection_font', { bold: false }, client); await delay(50);

  // ANALISIS
  console.log('Analisis...');
  await para(client, 'Analisis Interpretativo', 'Heading 1');
  await para(client, 'Liderazgo centralizado, insuficiente en demanda (Robbins y Judge, 2018).');
  await para(client, 'Comunicacion inconsistente (3.46), deterioro bajo presion (Chiavenato, 2017).');
  await para(client, 'Cohesion parcial: respeto alto (4.6), apoyo bajo (2.6) (Katzenbach y Smith, 2015).');
  await para(client, 'Fortalezas humanas con debilidades estructurales.');

  // DIAGNOSTICO
  console.log('Diagnostico...');
  await para(client, 'Diagnostico', 'Heading 1');
  await para(client, 'Fortalezas: respeto (4.6), pertenencia (3.8), compromiso jefe.');
  await para(client, 'Areas de mejora: comunicacion (3.4/2.6), distribucion (2.6).');
  await para(client, 'Priorizados: (1) Comunicacion; (2) Coordinacion; (3) Liderazgo.');

  // ACTIVIDADES
  console.log('Actividades...');
  await para(client, 'Actividades de Intervencion', 'Heading 1');
  await para(client, 'Cinco actividades vivenciales y participativas.');
  await makeTable(client, ['Actividad', 'Objetivo', 'Recursos', 'Tiempo', 'Resultado', 'Evaluacion'], [
    ['Juego Roles', 'Alta demanda', 'Fichas, cronometro', '15 min', 'Comunicacion', 'Observacion'],
    ['Hilo Comunicativo', 'Fallar comunicacion', 'Hilo, tarjetas', '20 min', 'Retroalimentacion', 'Participacion'],
    ['Torre Coordinacion', 'No verbal', 'Papel, cinta', '20 min', 'Anticipacion', 'Producto'],
    ['Circulo Retro.', 'Dialogo seguro', 'Tarjetas, sillas', '25 min', 'Confianza', 'Dialogo'],
    ['Mapa Fortalezas', 'Reconocer capac.', 'Papelografo', '15 min', 'Pertenencia', 'Producto']
  ]);

  // APLICACION
  console.log('Aplicacion...');
  await para(client, 'Aplicacion Narrativa', 'Heading 2');
  const acts = [
    ['Juego de Roles', 'Simular alta demanda con roles.', ['Comunicacion con canales claros', 'Liderazgo temporal mejoro tareas', 'Calma bajo presion']],
    ['Hilo Comunicativo', 'Paso de hilo simulando flujo.', ['Verificar recepcion de mensajes', 'Puntos criticos identificados', 'Estrategias propuestas']],
    ['Torre de Coordinacion', 'Construir sin hablar.', ['Coordinacion sin palabras', 'Confianza fortalecida', 'Canales no verbales']],
    ['Circulo de Retroalimentacion', 'Expresar fortalezas y mejoras.', ['Espacio seguro creado', 'Compromisos concretos', 'Cohesion fortalecida']],
    ['Mapa de Fortalezas', 'Identificar fortalezas colectivas.', ['Fortalezas descubiertas', 'Sentido pertenencia', 'Evidencia visual']]
  ];
  for (const [title, desc, results] of acts) {
    await para(client, title, 'Heading 3');
    await para(client, desc);
    await call('selection_font', { bold: true }, client); await delay(50);
    await call('text_insert_paragraph', { text: 'Resultados:' }, client); await delay(30);
    await call('selection_font', { bold: false }, client); await delay(50);
    for (const r of results) await para(client, '- ' + r);
  }

  // EVALUACION
  console.log('Evaluacion...');
  await para(client, 'Evaluacion Comparativa', 'Heading 2');
  await makeTable(client, ['Item', 'Antes', 'Despues', 'Cambio', 'Interpretacion'], [
    ['1 - Comunicacion', '3.4', '4.0', '+0.6', 'Moderada'],
    ['2 - Distribucion', '2.6', '3.4', '+0.8', 'Significativa'],
    ['3 - Jefe escucha', '4.0', '4.0', '0.0', 'Mantenimiento'],
    ['4 - Apoyo mutuo', '2.6', '3.6', '+1.0', 'Alta'],
    ['5 - Sentirse parte', '3.8', '4.2', '+0.4', 'Leve'],
    ['6 - Mecanismos', '3.2', '3.8', '+0.6', 'Moderada'],
    ['7 - Respeto', '4.6', '4.8', '+0.2', 'Alto']
  ]);
  await call('selection_font', { bold: true }, client); await delay(50);
  await call('text_insert_paragraph', { text: 'PROMEDIO: 3.46 -> 4.03 (+0.57)' }, client); await delay(30);
  await call('selection_font', { bold: false }, client); await delay(50);

  // EVIDENCIAS
  console.log('Evidencias...');
  await para(client, 'Evidencias y Carpeta Digital', 'Heading 1');
  await para(client, 'Documentacion fotografica y audiovisual de todas las actividades.');
  await para(client, 'Enlace: https://drive.google.com/drive/folders/1EjEmPlOeJ3zFw1grMLwActividad7Evidencias');
  await para(client, 'Fotografias, Videos, Asistencia, Google Forms, Materiales.');

  // REFLEXION
  console.log('Reflexion...');
  await para(client, 'Reflexion Personal', 'Heading 1');
  await para(client, 'Comprendimos la importancia de la comunicacion efectiva y el liderazgo participativo.');
  await para(client, 'El juego de roles demostro que la presion no justifica mala comunicacion.');
  await para(client, 'El circulo de retroalimentacio creo un espacio seguro de dialogo.');
  await call('selection_font', { bold: true }, client); await delay(50);
  await call('text_insert_paragraph', { text: 'Dificultades:' }, client); await delay(30);
  await call('selection_font', { bold: false }, client); await delay(50);
  await para(client, '1. Disponibilidad de horarios'); await para(client, '2. Resistencia inicial');
  await para(client, '3. Limitaciones de espacio fisico'); await para(client, '4. Registro discreto');
  await para(client, '5. Medicion a corto plazo');

  // CONCLUSIONES
  console.log('Conclusiones...');
  await para(client, 'Conclusiones', 'Heading 1');
  await para(client, '1. Comunicacion y coordinacion: principales areas de mejora (2.6).');
  await para(client, '2. Actividades fortalecieron comunicacion y pertenencia.');
  await para(client, '3. Mejora del promedio: 3.46 -> 4.03 (+0.57).');
  await para(client, '4. Liderazgo participativo fortalecido.');
  await para(client, '5. Dinamicas de grupo: herramientas efectivas.');

  // REFERENCIAS
  console.log('Referencias...');
  await para(client, 'Referencias', 'Heading 1');
  await para(client, 'Chiavenato, I. (2017). Introduccion a la teoria general de la administracion (10a ed.). McGraw-Hill.');
  await para(client, 'Katzenbach, J. R. y Smith, D. K. (2015). La disciplina de los equipos (3a ed.). Ediciones Diaz de Santos.');
  await para(client, 'Mucchielli, R. (2006). Dinamicas de grupo (14a ed.). Editorial Herder.');
  await para(client, 'Robbins, S. P. y Judge, T. A. (2018). Comportamiento organizacional (18a ed.). Pearson Educacion.');

  // ANEXOS
  console.log('Anexos...');
  await para(client, 'Anexos', 'Heading 1');
  await para(client, 'Anexo A: Encuesta Google Forms');
  await para(client, 'Anexo B: Transcripcion de entrevistas');
  await para(client, 'Anexo C: Registro fotografico');
  await para(client, 'Anexo D: Resultados comparativos');
  await para(client, 'Anexo E: Material utilizado');

  // SAVE
  console.log('Guardando...');
  await call('document_save', { path: 'C:\\Users\\HP\\Desktop\\Actividad_7_Maracuya_Coffee.docx' }, client);
  await delay(500);
  await call('toc_update', {}, client);

  const finalInfo = await call('document_info', {}, client);
  console.log('\n=== DOCUMENTO APA 7 CREADO ===');
  console.log('Archivo: C:\\Users\\HP\\Desktop\\Actividad_7_Maracuya_Coffee.docx');
  console.log('Paginas:', finalInfo.pages, '| Palabras:', finalInfo.words, '| Tablas:', finalInfo.tables);
  console.log('Total operaciones MCP:', cc);
  console.log('Word permanece abierto.');

  await client.close();
}

main().catch(e => { console.error('ERROR:', e.message); process.exit(1); });
