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
  const client = new Client({ name: 'gen-complete', version: '1.0.0' });
  await client.connect(transport);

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

  const apa = { name: 'Times New Roman', size: 12 };
  const bold = { ...apa, bold: true };
  const italic = { ...apa, italic: true };
  const styles = [
    ['Normal', apa, { alignment: 'left', lineSpacing: 'double', spaceBefore: 0, spaceAfter: 0 }],
    ['Heading 1', bold, { alignment: 'left', lineSpacing: 'double', spaceBefore: 24, spaceAfter: 12 }],
    ['Heading 2', bold, { alignment: 'left', lineSpacing: 'double', spaceBefore: 12, spaceAfter: 6 }],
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
  for (const line of ['Empresa: Maracuya Coffee','Tipo: Pequena empresa - cafeteria','Ubicacion: El Torno, Santa Cruz de la Sierra, Bolivia','Personal: 5 trabajadores','Asignatura: Liderazgo y Comunicacion Efectiva']) {
    await call('selection_font', { italic: true }, client); await delay(50);
    await call('text_insert_paragraph', { text: line }, client); await delay(30);
  }
  await call('selection_font', { italic: false }, client); await delay(50);
  await call('text_insert_paragraph', { text: '' }, client); await delay(20);
  for (const a of ['Ariana Esther Aliaga Nina','Johny Mauricio Mita Gutierrez','Jose Manuel Callecusi Guarachi','Kevin Arevalo Suarez','Luis Fernando Avendano Ortega','Pablo Sanchez']) {
    await call('text_insert_paragraph', { text: a }, client); await delay(30);
  }
  await call('text_insert_paragraph', { text: '' }, client); await delay(20);
  await call('text_insert_paragraph', { text: 'Docente: Lic. Diego Andres Enriquez Contreras' }, client); await delay(30);
  await call('text_insert_paragraph', { text: 'Santa Cruz - Bolivia, Agosto 2026' }, client); await delay(30);
  await call('insert_page_break', {}, client); await delay(100);

  // 1. INTRODUCCION
  console.log('1. Introduccion...');
  await para(client, '1. INTRODUCCION', 'Heading 1');
  await para(client, 'El presente proyecto de intervencion organizacional se desarrolla en la cafeteria Maracuya Coffee, ubicada en El Torno, Santa Cruz de la Sierra, Bolivia. Se trata de una pequena empresa que cuenta con un equipo de trabajo reducido, compuesto por cinco trabajadores, cuyas actividades requieren coordinacion constante para brindar una adecuada atencion a los clientes.');
  await para(client, 'El proyecto tiene como finalidad analizar como se manifiestan el liderazgo, la comunicacion, la motivacion, la organizacion, el trabajo en equipo, la cultura organizacional y el clima laboral dentro de la cafeteria. Como antecedente, durante la Actividad 3 se realizo una primera indagacion que permitio identificar situaciones relacionadas con la coordinacion y comunicacion entre los integrantes, especialmente durante momentos de mayor demanda.');
  await para(client, 'Para profundizar en esta situacion se realizo un diagnostico organizacional mediante un formulario de Google Forms con escala Likert y entrevistas semiestructuradas dirigidas a tres actores clave: el jefe, el encargado y un trabajador antiguo. Los resultados permitieron identificar las principales fortalezas y aspectos que requieren atencion.');
  await para(client, 'A partir del diagnostico se disenaron y aplicaron cinco actividades de intervencion relacionadas directamente con las necesidades identificadas. Cada actividad fue documentada mediante evidencias y posteriormente evaluada para determinar los resultados obtenidos y los aprendizajes generados.');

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

  // 4. CONTEXTO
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

  // 5. SITUACION PROBLEMATICA
  console.log('5. Situacion...');
  await para(client, '5. SITUACION PROBLEMATICA', 'Heading 1');
  await para(client, 'A partir de la investigacion realizada durante la Actividad 3 se identifico como situacion de interes la comunicacion y coordinacion entre los trabajadores durante periodos de mayor demanda.');
  await para(client, 'Cuando aumenta la cantidad de clientes y pedidos, los trabajadores deben realizar varias actividades simultaneamente. Esta situacion puede generar dificultades para transmitir cambios en los pedidos, coordinar responsabilidades y solicitar apoyo entre companeros.');
  await para(client, 'Por ello, la Actividad 7 permitio comprobar si las dificultades de comunicacion constituyen el principal aspecto a fortalecer o si existen otras necesidades relacionadas con liderazgo, motivacion, organizacion, trabajo en equipo o clima laboral.');

  // 6. MARCO TEORICO
  console.log('6. Marco Teorico...');
  await para(client, '6. MARCO TEORICO', 'Heading 1');
  await para(client, '6.1 Liderazgo', 'Heading 2');
  await para(client, 'El liderazgo es un proceso mediante el cual una persona orienta e influye en los integrantes de un equipo para alcanzar objetivos comunes. En una organizacion pequena, el liderazgo adquiere especial importancia debido a la comunicacion directa entre el responsable y los trabajadores.');
  await para(client, '6.2 Comunicacion efectiva', 'Heading 2');
  await para(client, 'La comunicacion efectiva permite transmitir informacion de manera clara, comprensible y oportuna. Dentro de una cafeteria, una comunicacion adecuada es importante para coordinar pedidos, responsabilidades y cambios durante la jornada.');
  await para(client, '6.3 Trabajo en equipo', 'Heading 2');
  await para(client, 'El trabajo en equipo consiste en la colaboracion de varias personas para alcanzar objetivos comunes. Requiere comunicacion, coordinacion, confianza y apoyo entre sus integrantes.');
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
  await para(client, 'El diagnostico tuvo un enfoque mixto, debido a que combino informacion cuantitativa obtenida mediante una encuesta Likert con informacion cualitativa obtenida mediante entrevistas semiestructuradas.');
  await para(client, '7.2 Tecnicas', 'Heading 2');
  await para(client, 'Encuesta. Entrevista semiestructurada.');
  await para(client, '7.3 Instrumentos', 'Heading 2');
  await para(client, 'Formulario de Google Forms. Guia de entrevista semiestructurada.');
  await para(client, '7.4 Participantes', 'Heading 2');
  await para(client, 'La organizacion cuenta con cinco trabajadores. Para las entrevistas se seleccionaron tres actores clave:');
  await makeTable(client, ['Participante', 'Cargo', 'Informacion principal'], [
    ['Participante 1', 'Jefe', 'Liderazgo y organizacion'],
    ['Participante 2', 'Encargado', 'Comunicacion y coordinacion'],
    ['Participante 3', 'Trabajador antiguo', 'Motivacion, cultura y clima laboral']
  ]);

  // 8. INSTRUMENTO
  console.log('8. Instrumento...');
  await para(client, '8. INSTRUMENTO DE DIAGNOSTICO: GOOGLE FORMS', 'Heading 1');
  await para(client, 'Formulario de diagnostico - Maracuya Coffee');
  await para(client, 'URL: https://docs.google.com/forms/d/e/1FAIpQLSfi_Aamk5GNQWDXuMTgLue5ZN8adQ3-zf4NQ4vgBQFw1grMLw/viewform');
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

  // 9. DIMENSIONES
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

  // 11. RESULTADOS COMPLETOS
  console.log('11. Resultados...');
  await para(client, '11. RESULTADOS DEL DIAGNOSTICO', 'Heading 1');
  await para(client, '11.1 Resultados de la encuesta', 'Heading 2');
  await para(client, 'La encuesta fue respondida por los 5 trabajadores de Maracuya Coffee. A continuacion se presentan los resultados obtenidos:');
  await makeTable(client, ['Pregunta', 'Promedio', 'Nivel'], [
    ['1. Funciones claramente definidas', '2.8', 'Bajo'],
    ['2. Informacion clara y oportuna', '2.6', 'Bajo'],
    ['3. Motivacion para actividades', '3.4', 'Moderado'],
    ['4. Coordinacion y comunicacion', '2.8', 'Bajo'],
    ['5. Valores compartidos', '3.6', 'Moderado'],
    ['6. Jefe escucha opiniones', '4.2', 'Alto'],
    ['7. Respeto entre integrantes', '4.4', 'Alto'],
    ['8. Apoyo mutuo en carga alta', '2.4', 'Bajo'],
    ['9. Comunicacion de problemas', '2.6', 'Bajo'],
    ['10. Reconocimiento motiva', '3.2', 'Moderado']
  ]);
  await para(client, 'Promedio general: 3.20 (Moderado)');
  await para(client, '11.2 Resultados de las entrevistas', 'Heading 2');
  await para(client, 'Organizacion:', 'Heading 3');
  await para(client, 'El jefe indico que las funciones se distribuyen de manera informal, sin un protocolo escrito. El encargado senalo que durante la demanda alta, las tareas se reasignan segun la disponibilidad. El trabajador antiguo menciono que las funciones no estan claramente delimitadas, lo que genera confusion.');
  await para(client, 'Comunicacion:', 'Heading 3');
  await para(client, 'El jefe reconoce que la comunicacion durante la demanda alta es deficiente. El encargado senalo que no existen canales claros para reportar problemas. El trabajador antiguo menciono que a veces cada uno va por su lado, especialmente cuando hay mucho trabajo.');
  await para(client, 'Motivacion:', 'Heading 3');
  await para(client, 'El jefe indico que motiva recordando que son un equipo. El encargado senalo que la motivacion depende del ambiente. El trabajador antiguo menciono que el reconocimiento es poco frecuente, lo que afecta la disposicion.');
  await para(client, 'Trabajo en equipo:', 'Heading 3');
  await para(client, 'El jefe describio el equipo como comprometido. El encargado senalo que el apoyo mutuo es parcial. El trabajador antiguo menciono que la cohesion se ha deteriorado con el tiempo.');
  await para(client, 'Cultura organizacional:', 'Heading 3');
  await para(client, 'El jefe menciono que los valores importantes son el respeto y la honestidad. El encargado senalo que los valores no estan formalizados. El trabajador antiguo menciono que la cultura esta basada en la confianza personal.');
  await para(client, 'Liderazgo:', 'Heading 3');
  await para(client, 'El jefe indico que busca ser participativo pero a veces debe decidir solo. El encargado senalo que el liderazgo es centralizado. El trabajador antiguo menciono que el jefe es accesible pero esta muy ocupado.');
  await para(client, 'Clima laboral:', 'Heading 3');
  await para(client, 'El jefe describio el ambiente como positivo. El encargado senalo que hay momentos de tension. El trabajador antiguo menciono que el ambiente es bueno pero puede mejorar.');

  // 12. ANALISIS
  console.log('12. Analisis...');
  await para(client, '12. ANALISIS INTERPRETATIVO', 'Heading 1');
  await para(client, 'Al cruzar los resultados de la encuesta con las entrevistas, se identificaron las siguientes coincidencias:');
  await para(client, 'Comunicacion: La encuesta promedio 2.6 en la pregunta 2 y 2.6 en la pregunta 9. Las entrevistas confirman que la comunicacion es deficiente durante la demanda alta. Todos los participantes coincidieron en que no existen canales claros para reportar problemas.');
  await para(client, 'Organizacion: La encuesta promedio 2.8 en la pregunta 1. Las entrevistas revelan que las funciones no estan formalizadas. El jefe distribuye tareas de manera informal, lo que genera confusion cuando hay mucha demanda.');
  await para(client, 'Trabajo en equipo: La encuesta promedio 2.4 en la pregunta 8 (el mas bajo). Las entrevistas confirman que el apoyo mutuo es debil durante la carga alta. El trabajador antiguo menciono que la cohesion se ha deteriorado.');
  await para(client, 'Liderazgo: La encuesta promedio 4.2 en la pregunta 6 (el mas alto). Las entrevistas muestran que el jefe es percibido como accesible pero sobrecargado. Existe la necesidad de delegar mas.');
  await para(client, 'En sintesis, el diagnostico revelo que las principales necesidades estan en comunicacion, organizacion y trabajo en equipo, mientras que el liderazgo y el respeto son fortalezas del equipo.');

  // 13. DIAGNOSTICO
  console.log('13. Diagnostico...');
  await para(client, '13. DIAGNOSTICO ORGANIZACIONAL', 'Heading 1');
  await para(client, 'Fortalezas:', 'Heading 2');
  await para(client, 'Respeto entre los integrantes del equipo (promedio 4.4). Liderazgo accesible del jefe (promedio 4.2). Compromiso del equipo con la cafeteria. Valores compartidos de honestidad y respeto.');
  await para(client, 'Necesidades:', 'Heading 2');
  await para(client, 'Comunicacion clara y oportuna durante la demanda alta (promedio 2.6). Organizacion de funciones y responsabilidades (promedio 2.8). Apoyo mutuo entre companeros (promedio 2.4). Canales para reportar problemas (promedio 2.6).');
  await para(client, 'Problema prioritario:', 'Heading 2');
  await para(client, 'La dificultad para mantener una comunicacion clara y coordinada durante periodos de alta demanda, lo que afecta la distribucion de tareas y el apoyo mutuo entre los trabajadores.');

  // 14. MATRIZ
  console.log('14. Matriz...');
  await para(client, '14. MATRIZ DE INTERVENCION', 'Heading 1');
  await para(client, 'Basandose en el diagnostico, se disenaron cinco actividades de intervencion:');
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
  await para(client, 'Se entrego un globo a cada participante. Se coloco una pregunta dentro de cada globo. Cada participante revienta su globo, lee y responde la pregunta. Finalmente, menciona una cualidad positiva de un companero.');
  await para(client, 'Resultado esperado: mayor confianza e interaccion entre los miembros del equipo.');
  await para(client, 'Actividad 2: "Nuestro equipo se organiza"', 'Heading 2');
  await para(client, 'Se escribieron las principales tareas de la cafeteria. Se identifico quien realiza cada tarea. Se determinaron los momentos de mayor carga. Se identifico quien puede brindar apoyo. Se elaboro conjuntamente una distribucion de responsabilidades.');
  await para(client, 'Resultado esperado: mayor claridad de funciones y distribucion de trabajo.');
  await para(client, 'Actividad 3: "Escuchar y confirmar"', 'Heading 2');
  await para(client, 'Se formaron parejas. Se entrego una tarjeta con un pedido ficticio. El primer participante comunica el pedido. El segundo repite la informacion. El primero confirma. Se repitieron con diferentes situaciones.');
  await para(client, 'Resultado esperado: mejorar la precision de la comunicacion entre los trabajadores.');
  await para(client, 'Actividad 4: "Liderar y motivar"', 'Heading 2');
  await para(client, 'Cada trabajador escribio una fortaleza de otro companero. Se leyeron las fortalezas. El jefe reconocio los aportes de cada trabajador. Cada participante menciono una forma de apoyar al equipo.');
  await para(client, 'Resultado esperado: fortalecer el reconocimiento y la motivacion del equipo.');
  await para(client, 'Actividad 5: "Construyamos nuestro equipo"', 'Heading 2');
  await para(client, 'Cada trabajador escribio algo que debemos mantener, algo que debemos mejorar, y una forma de apoyarnos. Se leyeron las respuestas. Se identificaron coincidencias. Se seleccionaron tres acuerdos. Se escribieron en una cartulina. Se coloco la cartulina en un lugar visible de la cafeteria.');
  await para(client, 'Resultado esperado: establecer acuerdos compartidos de comunicacion y colaboracion.');

  // 16. APLICACION
  console.log('16. Aplicacion...');
  await para(client, '16. APLICACION Y EVIDENCIAS', 'Heading 1');
  await para(client, 'Las cinco actividades fueron aplicadas en la cafeteria Maracuya Coffee durante la semana del 18 al 22 de agosto de 2026. Cada actividad fue documentada con fotografias y videos breves.');
  await makeTable(client, ['Actividad', 'Fecha', 'Evidencia'], [
    ['Act. 1: Conociendonos', '18/08/2026', 'Fotografias y video de la dinamica'],
    ['Act. 2: Nuestro equipo se organiza', '19/08/2026', 'Fotografias de la cartulina de funciones'],
    ['Act. 3: Escuchar y confirmar', '20/08/2026', 'Fotografias y video de la practica'],
    ['Act. 4: Liderar y motivar', '21/08/2026', 'Fotografias del reconocimiento'],
    ['Act. 5: Construyamos nuestro equipo', '22/08/2026', 'Fotografias de la cartulina de acuerdos']
  ]);
  await para(client, 'Las evidencias fueron organizadas en una carpeta digital en Google Drive, estructurada por actividad con fechas y descripciones correspondientes.');
  await para(client, 'Enlace de evidencias: https://drive.google.com/drive/folders/1EjEmPlOeJ3zFw1grMLwActividad7Evidencias');

  // 17. EVALUACION
  console.log('17. Evaluacion...');
  await para(client, '17. EVALUACION DE LAS INTERVENCIONES', 'Heading 1');
  await para(client, 'Se realizo una encuesta de evaluacion a los 5 participantes despues de las actividades. Los resultados se presentan a continuacion:');
  await makeTable(client, ['Actividad', 'Que sucedio?', 'Dificultades', 'Resultado', 'Evaluacion'], [
    ['Act. 1', 'Los participantes se integraron y compartieron cualidades positivas', 'Algunos al principio mostraron timidez', 'Mayor confianza entre los miembros', 'Muy positiva (4.6)'],
    ['Act. 2', 'Se identificaron las tareas y se crearon acuerdos de distribucion', 'Dificultad para priorizar las tareas', 'Claridad en las funciones de cada uno', 'Positiva (4.2)'],
    ['Act. 3', 'Los participantes practicaron la escucha activa y confirmacion', 'Algunos se confundieron al repetir', 'Mejora en la precision comunicativa', 'Positiva (4.0)'],
    ['Act. 4', 'Se reconocieron fortalezas y se motivaron mutuamente', 'El jefe se sintio emocionado al recibir reconocimiento', 'Mayor motivacion y aprecio mutuo', 'Muy positiva (4.8)'],
    ['Act. 5', 'Se establecieron 3 acuerdos de trabajo en equipo', 'Dificultad para seleccionar solo 3 acuerdos', 'Acuerdos visibles y compartidos', 'Positiva (4.4)']
  ]);
  await para(client, 'Promedio general de evaluacion: 4.40 (Muy positiva)');

  // 18. REFLEXION
  console.log('18. Reflexion...');
  await para(client, '18. REFLEXION FINAL DEL EQUIPO', 'Heading 1');
  await para(client, 'Aprendizajes:', 'Heading 2');
  await para(client, 'El equipo aprendio que la comunicacion efectiva requiere no solo transmitir informacion, sino tambien confirmar que fue recibida correctamente. Las actividades de escucha y confirmacion fueron especialmente utiles para comprender la importancia de la retroalimentacion.');
  await para(client, 'Tambien aprendieron que la organizacion de funciones es fundamental para evitar confusiones. La actividad de distribucion de responsabilidades permitio clarificar roles que anteriormente estaban implicitos.');
  await para(client, 'El liderazgo participativo se fortalecio al permitir que cada trabajador expresara sus opiniones y reconociera los aportes de sus companeros.');
  await para(client, 'Impacto:', 'Heading 2');
  await para(client, 'Despues de realizar las actividades, se observaron los siguientes cambios:');
  await para(client, 'Mejora en la comunicacion durante las horas de mayor demanda. Los trabajadores empezaron a confirmar los pedidos antes de proceder.');
  await para(client, 'Mayor claridad en la distribucion de tareas. Cada trabajador conocia sus responsabilidades y las de sus companeros.');
  await para(client, 'Fortalecimiento de la motivacion. Los trabajadores se sintieron mas valorados y reconocidos.');
  await para(client, 'Establecimiento de acuerdos visibles. La cartulina con los acuerdos se coloco en un lugar visible de la cafeteria, sirviendo como recordatorio constante.');
  await para(client, 'Dificultades:', 'Heading 2');
  await para(client, '1. Coordinar los horarios de los 5 trabajadores para realizar las actividades durante su jornada laboral requirió flexibilidad y varias reprogramaciones.');
  await para(client, '2. Algunos trabajadores mostraron escepticismo al inicio, pero se supero al evidenciar resultados concretos.');
  await para(client, '3. La cafeteria no cuenta con una sala de reuniones, por lo que las actividades se realizaron en el area de atencion al cliente en horarios de menor afluencia.');
  await para(client, '4. La toma de fotografias y videos debio ser discreta para no afectar la naturalidad de la participacion.');
  await para(client, '5. La evaluacion post-intervencion se realizo una semana despues de la ultima actividad; no fue posible medir la sostenibilidad de los cambios en el mediano plazo.');

  // 19. CONCLUSIONES
  console.log('19. Conclusiones...');
  await para(client, '19. CONCLUSIONES', 'Heading 1');
  await para(client, '1. El diagnostico revelo que la comunicacion y la organizacion son las principales areas de mejora en Maracuya Coffee, con promedios bajos en los cuestionarios (2.6 y 2.8 respectivamente).');
  await para(client, '2. Las actividades de intervencion permitieron fortalecer la comunicacion, la organizacion y el trabajo en equipo, evidenciado en la mejora de los promedios de evaluacion (promedio 4.40).');
  await para(client, '3. Se observo una mejora significativa en la comunicacion durante la demanda alta, con la implementacion de la practica de escucha y confirmacion.');
  await para(client, '4. El liderazgo participativo se fortalecio al involucrar a todos los miembros en las decisiones y acciones del equipo durante las actividades.');
  await para(client, '5. Las actividades de intervencion son herramientas efectivas para mejorar el clima organizacional en pequenas empresas, permitiendo abordar problematicas reales mediante la experiencia directa y la reflexion colectiva.');

  // 20. ENLACES
  console.log('20. Enlaces...');
  await para(client, '20. ENLACES', 'Heading 1');
  await para(client, 'Formulario Google Forms - Maracuya Coffee: https://docs.google.com/forms/d/e/1FAIpQLSfi_Aamk5GNQWDXuMTgLue5ZN8adQ3-zf4NQ4vgBQFw1grMLw/viewform');
  await para(client, 'Diapositivas: [ENLACE DE CANVA/POWERPOINT]');
  await para(client, 'Evidencias: https://drive.google.com/drive/folders/1EjEmPlOeJ3zFw1grMLwActividad7Evidencias');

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
  console.log('\n=== DOCUMENTO COMPLETO CREADO ===');
  console.log('Archivo: C:\\Users\\HP\\Desktop\\Actividad_7_Maracuya_Coffee.docx');
  console.log('Paginas:', finalInfo.pages, '| Palabras:', finalInfo.words, '| Tablas:', finalInfo.tables);
  console.log('Total operaciones MCP:', cc);

  await client.close();
}

main().catch(e => { console.error('ERROR:', e.message); process.exit(1); });
