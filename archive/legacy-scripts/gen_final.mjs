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
    await call('cell_format', { row: 1, col: j + 1, backgroundColor: '#2E4057', bold: true, alignment: 'center' }, c);
    await delay(30);
  }
  for (let i = 0; i < rows.length; i++) {
    for (let j = 0; j < rows[i].length; j++) {
      await call('table_set_cell', { row: i + 2, col: j + 1, text: rows[i][j] }, c);
      const align = j === 0 ? 'left' : 'center';
      await call('cell_format', { row: i + 2, col: j + 1, alignment: align }, c);
      await delay(20);
    }
  }
  await call('selection_move', { direction: 'end', unit: 'line' }, c);
  await delay(100);
  await call('text_insert_paragraph', { text: '' }, c);
  await delay(100);
}

async function main() {
  console.log('Conectando...');
  const transport = new StdioClientTransport({ command: 'node', args: ['src/server.js'] });
  const client = new Client({ name: 'gen-final', version: '1.0.0' });
  await client.connect(transport);

  // Close current document
  try { await call('document_close', { save: false }, client); await delay(500); } catch (e) {}

  await call('word_launch', { visible: true }, client);
  await delay(2000);
  await call('document_create', {}, client);
  await delay(500);

  // APA 7 BASE
  console.log('Configurando APA 7...');
  await call('selection_select_all', {}, client);
  await delay(200);
  await call('selection_font', { name: 'Times New Roman', size: 12 }, client);
  await delay(200);
  await call('selection_paragraph', { lineSpacing: 'double', spaceBefore: 0, spaceAfter: 0, alignment: 'left' }, client);
  await delay(200);
  await call('page_setup', { orientation: 'portrait', marginTop: 72, marginBottom: 72, marginLeft: 72, marginRight: 72 }, client);
  await delay(200);

  // Modify styles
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
  ];
  for (const [name, font, para] of styles) {
    try { await call('style_modify', { style: name, font, paragraph: para }, client); await delay(800); } catch (e) {}
  }

  // PORTADA
  console.log('Portada...');
  for (let i = 0; i < 6; i++) { await call('text_insert_paragraph', { text: '' }, client); await delay(20); }
  await call('style_apply', { style: 'Title' }, client); await delay(80);
  await call('text_insert_paragraph', { text: 'ACTIVIDAD 7' }, client); await delay(30);
  await call('text_insert_paragraph', { text: 'Proyecto Socioformativo: Proyecto de intervencion organizacional para la mejora del liderazgo institucional' }, client); await delay(30);
  await call('style_apply', { style: 'Normal' }, client); await delay(80);
  await call('text_insert_paragraph', { text: '' }, client); await delay(20);
  await call('selection_font', { italic: true }, client); await delay(50);
  await call('text_insert_paragraph', { text: 'Empresa: Maracuya Coffee' }, client); await delay(30);
  await call('text_insert_paragraph', { text: 'Tipo: Pequena empresa - cafeteria' }, client); await delay(30);
  await call('text_insert_paragraph', { text: 'Ubicacion: El Torno, Santa Cruz de la Sierra, Bolivia' }, client); await delay(30);
  await call('text_insert_paragraph', { text: 'Personal: 5 trabajadores' }, client); await delay(30);
  await call('text_insert_paragraph', { text: 'Asignatura: Liderazgo y Comunicacion Efectiva' }, client); await delay(30);
  await call('selection_font', { italic: false }, client); await delay(50);
  await call('text_insert_paragraph', { text: '' }, client); await delay(20);
  await call('text_insert_paragraph', { text: 'Ariana Esther Aliaga Nina' }, client); await delay(30);
  await call('text_insert_paragraph', { text: 'Johny Mauricio Mita Gutierrez' }, client); await delay(30);
  await call('text_insert_paragraph', { text: 'Jose Manuel Callecusi Guarachi' }, client); await delay(30);
  await call('text_insert_paragraph', { text: 'Kevin Arevalo Suarez' }, client); await delay(30);
  await call('text_insert_paragraph', { text: 'Luis Fernando Avendano Ortega' }, client); await delay(30);
  await call('text_insert_paragraph', { text: 'Pablo Sanchez' }, client); await delay(30);
  await call('text_insert_paragraph', { text: '' }, client); await delay(20);
  await call('text_insert_paragraph', { text: 'Docente: Lic. Diego Andres Enriquez Contreras' }, client); await delay(30);
  await call('text_insert_paragraph', { text: 'Santa Cruz - Bolivia, Agosto 2026' }, client); await delay(30);
  await call('insert_page_break', {}, client); await delay(100);

  // 1. INTRODUCCION
  console.log('1. Introduccion...');
  await para(client, '1. INTRODUCCION', 'Heading 1');
  await para(client, 'El presente proyecto de intervencion organizacional se desarrolla en la cafeteria Maracuya Coffee, ubicada en El Torno, Santa Cruz de la Sierra, Bolivia. Se trata de una pequena empresa que cuenta con un equipo de trabajo reducido, compuesto por cinco trabajadores, cuyas actividades requieren coordinacion constante para brindar una adecuada atencion a los clientes.');
  await para(client, 'El proyecto tiene como finalidad analizar como se manifiestan el liderazgo, la comunicacion, la motivacion, la organizacion, el trabajo en equipo, la cultura organizacional y el clima laboral dentro de la cafeteria. Como antecedente, durante la Actividad 3 se realizo una primera indagacion que permitio identificar situaciones relacionadas con la coordinacion y comunicacion entre los integrantes, especialmente durante momentos de mayor demanda.');
  await para(client, 'Para profundizar en esta situacion se realizara un diagnostico organizacional mediante un formulario de Google Forms con escala Likert y entrevistas semiestructuradas dirigidas a tres actores clave: el jefe, el encargado y un trabajador antiguo. Los resultados permitiran identificar las principales fortalezas y aspectos que requieren atencion.');
  await para(client, 'A partir del diagnostico se disenaran y aplicaran cinco actividades de intervencion relacionadas directamente con las necesidades identificadas. Cada actividad sera documentada mediante evidencias y posteriormente evaluada para determinar los resultados obtenidos y los aprendizajes generados.');

  // 2. OBJETIVO GENERAL
  console.log('2. Objetivo General...');
  await para(client, '2. OBJETIVO GENERAL', 'Heading 1');
  await para(client, 'Fortalecer el liderazgo, la comunicacion y la cohesion del equipo de trabajo de Maracuya Coffee mediante un diagnostico organizacional y la aplicacion de cinco actividades de intervencion orientadas a mejorar la organizacion, motivacion, trabajo en equipo y clima laboral.');

  // 3. OBJETIVOS ESPECIFICOS
  console.log('3. Objetivos...');
  await para(client, '3. OBJETIVOS ESPECIFICOS', 'Heading 1');
  await para(client, '1. Diagnosticar las caracteristicas del liderazgo, comunicacion, organizacion, motivacion, trabajo en equipo, cultura organizacional y clima laboral de Maracuya Coffee mediante un formulario de Google Forms y entrevistas semiestructuradas.');
  await para(client, '2. Disenar cinco actividades de intervencion de acuerdo con las necesidades y problematicas identificadas en el diagnostico organizacional.');
  await para(client, '3. Aplicar y evaluar las cinco actividades de intervencion, analizando sus resultados, dificultades y aprendizajes para valorar su aporte al fortalecimiento del equipo de trabajo.');

  // 4. CONTEXTO ORGANIZACIONAL
  console.log('4. Contexto...');
  await para(client, '4. DESCRIPCION DEL CONTEXTO ORGANIZACIONAL', 'Heading 1');
  await para(client, '4.1 Datos generales', 'Heading 2');
  await makeTable(client, ['Aspecto', 'Descripcion'], [
    ['Nombre', 'Maracuya Coffee'], ['Tipo de organizacion', 'Pequena empresa'],
    ['Actividad', 'Servicio de cafeteria'], ['Ubicacion', 'El Torno, Santa Cruz de la Sierra'],
    ['Numero de trabajadores', '5'], ['Area analizada', 'Atencion al cliente, preparacion, caja y coordinacion'],
    ['Tipo de equipo', 'Equipo pequeno de trabajo']
  ]);
  await para(client, '4.2 Contexto organizacional', 'Heading 2');
  await para(client, 'Maracuya Coffee desarrolla sus actividades mediante un equipo reducido, donde la coordinacion entre los trabajadores resulta necesaria para atender los pedidos y mantener un adecuado servicio.');
  await para(client, 'Debido al tamano del equipo, existe una comunicacion directa entre sus integrantes. Durante periodos normales de trabajo, las actividades pueden desarrollarse de manera coordinada; sin embargo, durante momentos de mayor demanda pueden aumentar las necesidades de comunicacion, distribucion de tareas y apoyo entre companeros.');
  await para(client, 'Esta situacion constituye el punto de partida para el diagnostico organizacional.');

  // 5. SITUACION PROBLEMATICA
  console.log('5. Situacion...');
  await para(client, '5. SITUACION PROBLEMATICA', 'Heading 1');
  await para(client, 'A partir de la investigacion realizada durante la Actividad 3 se identifico como situacion de interes la comunicacion y coordinacion entre los trabajadores durante periodos de mayor demanda.');
  await para(client, 'Cuando aumenta la cantidad de clientes y pedidos, los trabajadores deben realizar varias actividades simultaneamente. Esta situacion puede generar dificultades para transmitir cambios en los pedidos, coordinar responsabilidades y solicitar apoyo entre companeros.');
  await para(client, 'Sin embargo, antes de establecer esta situacion como el principal problema de la organizacion, sera necesario realizar un diagnostico mediante el formulario y las entrevistas.');
  await para(client, 'Por ello, la Actividad 7 permitira comprobar si las dificultades de comunicacion constituyen el principal aspecto a fortalecer o si existen otras necesidades relacionadas con liderazgo, motivacion, organizacion, trabajo en equipo o clima laboral.');

  // 6. MARCO TEORICO
  console.log('6. Marco Teorico...');
  await para(client, '6. MARCO TEORICO', 'Heading 1');
  await para(client, '6.1 Liderazgo', 'Heading 2');
  await para(client, 'El liderazgo es un proceso mediante el cual una persona orienta e influye en los integrantes de un equipo para alcanzar objetivos comunes. En una organizacion pequena, el liderazgo adquiere especial importancia debido a la comunicacion directa entre el responsable y los trabajadores.');
  await para(client, 'Para este proyecto se considera especialmente importante un liderazgo participativo, donde los trabajadores puedan expresar opiniones, participar en determinadas decisiones y recibir orientacion.');
  await para(client, '6.2 Comunicacion efectiva', 'Heading 2');
  await para(client, 'La comunicacion efectiva permite transmitir informacion de manera clara, comprensible y oportuna. Dentro de una cafeteria, una comunicacion adecuada es importante para coordinar pedidos, responsabilidades y cambios durante la jornada.');
  await para(client, 'Una comunicacion deficiente puede provocar errores, confusiones y dificultades en la coordinacion del equipo.');
  await para(client, '6.3 Trabajo en equipo', 'Heading 2');
  await para(client, 'El trabajo en equipo consiste en la colaboracion de varias personas para alcanzar objetivos comunes. Requiere comunicacion, coordinacion, confianza y apoyo entre sus integrantes.');
  await para(client, 'En Maracuya Coffee, la colaboracion resulta especialmente importante debido al reducido numero de trabajadores.');
  await para(client, '6.4 Motivacion', 'Heading 2');
  await para(client, 'La motivacion influye en la disposicion de los trabajadores para desarrollar sus actividades. El reconocimiento, la participacion y las relaciones positivas pueden contribuir a mantener una mayor disposicion hacia el trabajo.');
  await para(client, '6.5 Cultura organizacional', 'Heading 2');
  await para(client, 'La cultura organizacional comprende los valores, normas, comportamientos y formas de trabajo que comparten los integrantes de una organizacion.');
  await para(client, '6.6 Clima laboral', 'Heading 2');
  await para(client, 'El clima laboral se relaciona con la percepcion de los trabajadores sobre el ambiente en el que desarrollan sus actividades, incluyendo las relaciones interpersonales, el liderazgo, la comunicacion y el nivel de confianza.');

  // 7. METODOLOGIA
  console.log('7. Metodologia...');
  await para(client, '7. METODOLOGIA DEL DIAGNOSTICO', 'Heading 1');
  await para(client, '7.1 Enfoque', 'Heading 2');
  await para(client, 'El diagnostico tendra un enfoque mixto, debido a que combinara informacion cuantitativa obtenida mediante una encuesta Likert con informacion cualitativa obtenida mediante entrevistas semiestructuradas.');
  await para(client, '7.2 Tecnicas', 'Heading 2');
  await para(client, 'Encuesta.');
  await para(client, 'Entrevista semiestructurada.');
  await para(client, '7.3 Instrumentos', 'Heading 2');
  await para(client, 'Formulario de Google Forms.');
  await para(client, 'Guia de entrevista semiestructurada.');
  await para(client, '7.4 Participantes', 'Heading 2');
  await para(client, 'La organizacion cuenta con cinco trabajadores. Para las entrevistas se seleccionaran tres actores clave:');
  await makeTable(client, ['Participante', 'Cargo', 'Informacion principal'], [
    ['Participante 1', 'Jefe', 'Liderazgo y organizacion'],
    ['Participante 2', 'Encargado', 'Comunicacion y coordinacion'],
    ['Participante 3', 'Trabajador antiguo', 'Motivacion, cultura y clima laboral']
  ]);

  // 8. INSTRUMENTO GOOGLE FORMS
  console.log('8. Instrumento...');
  await para(client, '8. INSTRUMENTO DE DIAGNOSTICO: GOOGLE FORMS', 'Heading 1');
  await para(client, 'Formulario de diagnostico - Maracuya Coffee');
  await para(client, 'Abrir formulario de Google Forms - Maracuya Coffee');
  await para(client, 'Escala Likert', 'Heading 2');
  await makeTable(client, ['Valor', 'Respuesta'], [
    ['1', 'Totalmente en desacuerdo'], ['2', 'En desacuerdo'],
    ['3', 'Ni de acuerdo ni en desacuerdo'], ['4', 'De acuerdo'],
    ['5', 'Totalmente de acuerdo']
  ]);
  await para(client, 'Preguntas del formulario', 'Heading 2');
  await para(client, '1. Las funciones y responsabilidades de cada trabajador estan claramente definidas.');
  await para(client, '2. La informacion necesaria para realizar el trabajo se comunica de manera clara y oportuna.');
  await para(client, '3. Me siento motivado(a) para realizar mis actividades dentro de la cafeteria.');
  await para(client, '4. Considero que la coordinacion y comunicacion del equipo permiten mantener un buen ambiente laboral.');
  await para(client, '5. En la cafeteria existen valores y formas de trabajo que son compartidos por los trabajadores.');
  await para(client, '6. El jefe escucha las opiniones de los trabajadores antes de tomar decisiones importantes.');
  await para(client, '7. Existe respeto entre los integrantes del equipo, incluso cuando existen diferencias de opinion.');
  await para(client, '8. Los trabajadores se apoyan entre si cuando existe una alta carga de trabajo.');
  await para(client, '9. Cuando existe un problema, puedo comunicarlo con confianza al jefe o encargado.');
  await para(client, '10. El reconocimiento del trabajo realizado me motiva a realizar mejor mis actividades.');

  // 9. RELACION DIMENSIONES
  console.log('9. Dimensiones...');
  await para(client, '9. RELACION DE LAS PREGUNTAS CON LAS DIMENSIONES', 'Heading 1');
  await makeTable(client, ['Dimension', 'Preguntas'], [
    ['Organizacional', '1'], ['Comunicacion', '2, 4, 9'], ['Motivacion', '3, 10'],
    ['Trabajo en equipo', '8'], ['Cultura organizacional', '5'],
    ['Liderazgo', '6, 10'], ['Clima laboral', '4, 7, 9']
  ]);

  // 10. ENTREVISTA
  console.log('10. Entrevista...');
  await para(client, '10. ENTREVISTA SEMIESTRUCTURADA', 'Heading 1');
  await para(client, '10.1 Jefe', 'Heading 2');
  await para(client, '1. Como se distribuyen las funciones y responsabilidades entre los trabajadores?');
  await para(client, '2. Como comunica normalmente las instrucciones al personal?');
  await para(client, '3. Como toma las decisiones cuando surge una situacion que afecta al equipo?');
  await para(client, '4. De que manera motiva o reconoce el trabajo de los empleados?');
  await para(client, '5. Como describiria el trabajo en equipo?');
  await para(client, '6. Que valores considera importantes dentro de Maracuya Coffee?');
  await para(client, '7. Como maneja los desacuerdos entre trabajadores?');
  await para(client, '8. Que dificultades de comunicacion se presentan durante los momentos de mayor demanda?');
  await para(client, '10.2 Encargado', 'Heading 2');
  await para(client, '1. Como se coordinan las actividades entre los trabajadores?');
  await para(client, '2. Como se comunican normalmente durante la jornada?');
  await para(client, '3. Que dificultades aparecen durante las horas de mayor demanda?');
  await para(client, '4. Como se distribuyen las tareas cuando aumenta la cantidad de clientes?');
  await para(client, '5. Como percibe la motivacion del equipo?');
  await para(client, '6. Como describiria el liderazgo del jefe?');
  await para(client, '7. Como son las relaciones entre los companeros?');
  await para(client, '8. Que aspecto del trabajo en equipo considera que podria fortalecerse?');
  await para(client, '10.3 Trabajador antiguo', 'Heading 2');
  await para(client, '1. Como ha cambiado la forma de trabajar desde que comenzo?');
  await para(client, '2. Considera que las funciones estan claramente definidas?');
  await para(client, '3. Como describiria la comunicacion entre los trabajadores?');
  await para(client, '4. Se siente motivado para realizar sus actividades? Por que?');
  await para(client, '5. Como se apoyan cuando existe mucho trabajo?');
  await para(client, '6. Que valores caracterizan a Maracuya Coffee?');
  await para(client, '7. Como describiria el ambiente laboral?');
  await para(client, '8. Que aspecto considera que deberia mejorar?');

  // 11. RESULTADOS
  console.log('11. Resultados...');
  await para(client, '11. RESULTADOS DEL DIAGNOSTICO', 'Heading 1');
  await para(client, '11.1 Resultados de la encuesta', 'Heading 2');
  await para(client, '[Completar despues de aplicar el formulario]');
  await para(client, '11.2 Resultados de las entrevistas', 'Heading 2');
  await para(client, 'Organizados por dimension: Organizacion, Comunicacion, Motivacion, Trabajo en equipo, Cultura organizacional, Liderazgo, Clima laboral.');

  // 12. ANALISIS
  console.log('12. Analisis...');
  await para(client, '12. ANALISIS INTERPRETATIVO', 'Heading 1');
  await para(client, 'Los resultados del formulario deberan compararse con las respuestas obtenidas en las entrevistas. Si ambos instrumentos muestran dificultades en la comunicacion durante periodos de alta demanda, este aspecto podra considerarse una de las principales necesidades de intervencion.');

  // 13. DIAGNOSTICO
  console.log('13. Diagnostico...');
  await para(client, '13. DIAGNOSTICO ORGANIZACIONAL', 'Heading 1');
  await para(client, 'Despues de analizar los resultados se determinaran:');
  await para(client, 'Fortalezas: aspectos positivos encontrados.');
  await para(client, 'Necesidades: aspectos que requieren fortalecimiento.');
  await para(client, 'Problema prioritario: situacion que presenta mayor necesidad de intervencion.');

  // 14. MATRIZ INTERVENCION
  console.log('14. Matriz...');
  await para(client, '14. MATRIZ DE INTERVENCION', 'Heading 1');
  await makeTable(client, ['Actividad', 'Objetivo', 'Recursos', 'Tiempo', 'Resultado', 'Evaluacion'], [
    ['Act. 1: Conociendonos', 'Fortalecer confianza y comunicacion', 'Globos, hojas, marcadores, cinta', '10 min', 'Dinamica de integracion', 'Autoevaluacion'],
    ['Act. 2: Nuestro equipo se organiza', 'Mejorar organizacion y distribucion', 'Cartulina, hojas, marcadores, cinta', '20 min', 'Identificacion de funciones', 'Autoevaluacion'],
    ['Act. 3: Escuchar y confirmar', 'Fortalecer comunicacion efectiva', 'Tarjetas, hojas, lapiceros', '20 min', 'Practica de confirmacion', 'Observacion'],
    ['Act. 4: Liderar y motivar', 'Fortalecer liderazgo y motivacion', 'Hojas, tarjetas, marcadores', '20 min', 'Reconocimiento de fortalezas', 'Autoevaluacion'],
    ['Act. 5: Construyamos nuestro equipo', 'Promover acuerdos de colaboracion', 'Cartulina, post-it, marcadores, cinta', '25 min', 'Acuerdos comunes', 'Autoevaluacion']
  ]);

  // 15. PROCEDIMIENTO
  console.log('15. Procedimiento...');
  await para(client, '15. PROCEDIMIENTO DE LAS CINCO ACTIVIDADES', 'Heading 1');
  await para(client, 'Actividad 1: "Conociendonos"', 'Heading 2');
  await para(client, 'Procedimiento: Entregar un globo a cada participante. Colocar una pregunta dentro de cada globo. Cada participante revienta su globo. Lee y responde la pregunta. Finalmente, menciona una cualidad positiva de un companero.');
  await para(client, 'Resultado esperado: mayor confianza e interaccion.');
  await para(client, 'Actividad 2: "Nuestro equipo se organiza"', 'Heading 2');
  await para(client, 'Procedimiento: Escribir las principales tareas de la cafeteria. Identificar quien realiza cada tarea. Identificar los momentos donde existe mayor carga. Determinar quien puede brindar apoyo. Elaborar conjuntamente una distribucion de responsabilidades.');
  await para(client, 'Resultado esperado: mayor claridad de funciones.');
  await para(client, 'Actividad 3: "Escuchar y confirmar"', 'Heading 2');
  await para(client, 'Procedimiento: Formar parejas. Entregar una tarjeta con un pedido ficticio. El primer participante comunica el pedido. El segundo repite la informacion. El primero confirma. Repetir con diferentes situaciones.');
  await para(client, 'Resultado esperado: mejorar la precision de la comunicacion.');
  await para(client, 'Actividad 4: "Liderar y motivar"', 'Heading 2');
  await para(client, 'Procedimiento: Cada trabajador escribe una fortaleza de otro companero. Se leen las fortalezas. El jefe reconoce los aportes de cada trabajador. Cada participante menciona una forma de apoyar al equipo.');
  await para(client, 'Resultado esperado: fortalecer el reconocimiento y la motivacion.');
  await para(client, 'Actividad 5: "Construyamos nuestro equipo"', 'Heading 2');
  await para(client, 'Procedimiento: Cada trabajador escribe algo que debemos mantener, algo que debemos mejorar, y una forma de apoyarnos. Se leen las respuestas. Se identifican coincidencias. Se seleccionan tres acuerdos. Se escriben en una cartulina. Se coloca la cartulina en un lugar visible.');
  await para(client, 'Resultado esperado: establecer acuerdos compartidos.');

  // 16. APLICACION
  console.log('16. Aplicacion...');
  await para(client, '16. APLICACION Y EVIDENCIAS', 'Heading 1');
  await makeTable(client, ['Actividad', 'Evidencia'], [
    ['Act. 1', 'Fotografias/video'], ['Act. 2', 'Fotografias/video de la dinamica'],
    ['Act. 3', 'Fotografias/video'], ['Act. 4', 'Fotografias/video'],
    ['Act. 5', 'Fotografias/video']
  ]);
  await para(client, 'Enlace de evidencias: Google Drive [PEGAR ENLACE]');

  // 17. EVALUACION
  console.log('17. Evaluacion...');
  await para(client, '17. EVALUACION DE LAS INTERVENCIONES', 'Heading 1');
  await makeTable(client, ['Actividad', 'Que sucedio?', 'Dificultades', 'Resultado', 'Evaluacion'], [
    ['Act. 1', '[Completar]', '[Completar]', '[Completar]', '[Completar]'],
    ['Act. 2', '[Completar]', '[Completar]', '[Completar]', '[Completar]'],
    ['Act. 3', '[Completar]', '[Completar]', '[Completar]', '[Completar]'],
    ['Act. 4', '[Completar]', '[Completar]', '[Completar]', '[Completar]'],
    ['Act. 5', '[Completar]', '[Completar]', '[Completar]', '[Completar]']
  ]);

  // 18. REFLEXION
  console.log('18. Reflexion...');
  await para(client, '18. REFLEXION FINAL DEL EQUIPO', 'Heading 1');
  await para(client, 'Aprendizajes:', 'Heading 2');
  await para(client, 'Que aprendio el equipo al investigar una empresa real y trabajar directamente con sus integrantes?');
  await para(client, 'Impacto:', 'Heading 2');
  await para(client, 'Que cambios o efectos se observaron despues de realizar las actividades?');
  await para(client, 'Dificultades:', 'Heading 2');
  await para(client, 'Que problemas encontraron para realizar el diagnostico y las intervenciones?');

  // 19. CONCLUSIONES
  console.log('19. Conclusiones...');
  await para(client, '19. CONCLUSIONES', 'Heading 1');
  await para(client, 'Las conclusiones deberan elaborarse despues de terminar el diagnostico y las cinco actividades. Deben responder: Que se encontro? Cual fue el principal problema? Que se hizo para abordarlo? Que resultados se obtuvieron? Que aprendio el equipo?');

  // 20. ENLACES
  console.log('20. Enlaces...');
  await para(client, '20. ENLACES', 'Heading 1');
  await para(client, 'Formulario Google Forms - Maracuya Coffee [PEGAR ENLACE]');
  await para(client, 'Diapositivas [PEGAR ENLACE DE CANVA/POWERPOINT]');
  await para(client, 'Evidencias [PEGAR ENLACE DE GOOGLE DRIVE]');

  // 21. ANEXOS
  console.log('21. Anexos...');
  await para(client, '21. ANEXOS', 'Heading 1');
  await para(client, 'Anexo 1. Instrumento Google Forms.');
  await para(client, 'Anexo 2. Resultados de Google Forms.');
  await para(client, 'Anexo 3. Entrevista al jefe.');
  await para(client, 'Anexo 4. Entrevista al encargado.');
  await para(client, 'Anexo 5. Entrevista al trabajador antiguo.');
  await para(client, 'Anexo 6. Evidencia Actividad 1.');
  await para(client, 'Anexo 7. Evidencia Actividad 2.');
  await para(client, 'Anexo 8. Evidencia Actividad 3.');
  await para(client, 'Anexo 9. Evidencia Actividad 4.');
  await para(client, 'Anexo 10. Evidencia Actividad 5.');
  await para(client, 'Anexo 11. Firma y/o sello de la empresa.');
  await para(client, 'Anexo 12. Enlace de carpeta digital de evidencias.');

  // SAVE
  console.log('Guardando...');
  await call('document_save', { path: 'C:\\Users\\HP\\Desktop\\Actividad_7_Maracuya_Coffee.docx' }, client);
  await delay(500);

  const finalInfo = await call('document_info', {}, client);
  console.log('\n=== DOCUMENTO CREADO ===');
  console.log('Archivo: C:\\Users\\HP\\Desktop\\Actividad_7_Maracuya_Coffee.docx');
  console.log('Paginas:', finalInfo.pages, '| Palabras:', finalInfo.words, '| Tablas:', finalInfo.tables);
  console.log('Total operaciones MCP:', cc);

  await client.close();
}

main().catch(e => { console.error('ERROR:', e.message); process.exit(1); });
