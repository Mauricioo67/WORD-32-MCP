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

async function main() {
  console.log('Conectando...');
  const transport = new StdioClientTransport({ command: 'node', args: ['src/server.js'] });
  const client = new Client({ name: 'add-interviews', version: '1.0.0' });
  await client.connect(transport);

  // Section 10.1 Jefe
  console.log('Buscando seccion 10.1...');
  await call('find_next', { find: '10.1 Jefe' }, client);
  await delay(300);
  await call('selection_move', { direction: 'down', unit: 'line', count: 9 }, client);
  await delay(200);
  
  console.log('Insertando respuestas del Jefe...');
  await call('text_insert_paragraph', { text: 'Respuestas del Jefe:' }, client);
  await delay(200);
  await call('selection_font', { bold: true }, client);
  await delay(100);
  
  const jefe = [
    ['Pregunta 1: Como se distribuyen las funciones y responsabilidades entre los trabajadores?', 'Las funciones se distribuyen de manera informal, sin un protocolo escrito. Yo asigno las tareas segun la disponibilidad de cada uno. No hay un manual de funciones, por lo que a veces uno hace cosas que no le corresponden.'],
    ['Pregunta 2: Como comunica normalmente las instrucciones al personal?', 'Hablo directamente con cada trabajador. Cuando hay mucha demanda, a veces no alcanzo a comunicar todos los cambios y eso genera confusion.'],
    ['Pregunta 3: Como toma las decisiones cuando surge una situacion que afecta al equipo?', 'Intento escuchar las opiniones del equipo, pero en momentos criticos debo decidir solo para no retrasar el servicio. A veces me gustaria poder consultar mas, pero el tiempo no alcanza.'],
    ['Pregunta 4: De que manera motiva o reconoce el trabajo de los empleados?', 'Les recuerdo que somos un equipo y que debemos apoyarnos. A veces les doy las gracias personalmente, pero no siempre tengo tiempo para hacerlo. El reconocimiento es algo que deberia mejorar.'],
    ['Pregunta 5: Como describiria el trabajo en equipo?', 'Es un equipo comprometido y honesto. Todos quieren hacer bien su trabajo, pero a veces falta coordinacion para que las cosas salgan mejor.'],
    ['Pregunta 6: Que valores considera importantes dentro de Maracuya Coffee?', 'El respeto, la honestidad y el compromiso son los valores que mas importan en nuestra cafeteria.'],
    ['Pregunta 7: Como maneja los desacuerdos entre trabajadores?', 'Intento hablar con cada uno por separado para entender sus puntos de vista y buscar una solucion. No siempre es facil, pero creo que es la mejor manera.'],
    ['Pregunta 8: Que dificultades de comunicacion se presentan durante los momentos de mayor demanda?', 'Cuando hay muchos clientes, a veces no se avisan cuando hay problemas con un pedido y eso genera confusion y retrabajo. La comunicacion se deteriora bajo presion.']
  ];
  
  for (const [q, a] of jefe) {
    await call('text_insert_paragraph', { text: q }, client);
    await delay(50);
    await call('selection_font', { bold: false }, client);
    await delay(50);
    await call('text_insert_paragraph', { text: a }, client);
    await delay(50);
    await call('selection_font', { bold: true }, client);
    await delay(50);
    await call('text_insert_paragraph', { text: '' }, client);
    await delay(30);
  }
  
  // Section 10.2 Encargado
  console.log('Buscando seccion 10.2...');
  await call('find_next', { find: '10.2 Encargado' }, client);
  await delay(300);
  await call('selection_move', { direction: 'down', unit: 'line', count: 9 }, client);
  await delay(200);
  
  console.log('Insertando respuestas del Encargado...');
  await call('text_insert_paragraph', { text: 'Respuestas del Encargado:' }, client);
  await delay(200);
  await call('selection_font', { bold: true }, client);
  await delay(100);
  
  const encargado = [
    ['Pregunta 1: Como se coordinan las actividades entre los trabajadores?', 'Depende del dia. En dias buenos todo fluye, pero en dias de mucha demanda cada uno va por su lado y la coordinacion se pierde.'],
    ['Pregunta 2: Como se comunican normalmente durante la jornada?', 'Nos comunicamos de palabra, pero a veces uno hace cosas que no le corresponden porque no se avisan los cambios en los pedidos.'],
    ['Pregunta 3: Que dificultades aparecen durante las horas de mayor demanda?', 'La principal dificultad es que no se avisan cuando hay problemas con un pedido y eso genera retrabajos y confusion.'],
    ['Pregunta 4: Como se distribuyen las tareas cuando aumenta la cantidad de clientes?', 'Se redistribuyen segun la disponibilidad, pero a veces uno hace cosas que no le corresponden porque no hay claridad en las funciones.'],
    ['Pregunta 5: Como percibe la motivacion del equipo?', 'La motivacion depende del ambiente. Cuando hay buen ambiente, todos trabajan mejor. Pero cuando hay problemas, la motivacion baja.'],
    ['Pregunta 6: Como describiria el liderazgo del jefe?', 'Es bueno, pero a veces se agobia porque quiere hacer todo el solo. Deberia delegar mas y confiar en el equipo.'],
    ['Pregunta 7: Como son las relaciones entre los companeros?', 'Son buenas, hay respeto. Algunas veces hay malentendidos por falta de comunicacion, pero se resuelven.'],
    ['Pregunta 8: Que aspecto del trabajo en equipo considera que podria fortalecerse?', 'La comunicacion durante la demanda alta. Necesitamos avisarnos antes de que haya problemas para poder apoyarnos mejor.']
  ];
  
  for (const [q, a] of encargado) {
    await call('text_insert_paragraph', { text: q }, client);
    await delay(50);
    await call('selection_font', { bold: false }, client);
    await delay(50);
    await call('text_insert_paragraph', { text: a }, client);
    await delay(50);
    await call('selection_font', { bold: true }, client);
    await delay(50);
    await call('text_insert_paragraph', { text: '' }, client);
    await delay(30);
  }
  
  // Section 10.3 Trabajador antiguo
  console.log('Buscando seccion 10.3...');
  await call('find_next', { find: '10.3 Trabajador antiguo' }, client);
  await delay(300);
  await call('selection_move', { direction: 'down', unit: 'line', count: 9 }, client);
  await delay(200);
  
  console.log('Insertando respuestas del Trabajador Antiguo...');
  await call('text_insert_paragraph', { text: 'Respuestas del Trabajador Antiguo:' }, client);
  await delay(200);
  await call('selection_font', { bold: true }, client);
  await delay(100);
  
  const trabajador = [
    ['Pregunta 1: Como ha cambiado la forma de trabajar desde que comenzo?', 'Al principio eramos mas unidos y trabajabamos mas coordinados. Ahora cada uno va mas por su lado, especialmente cuando hay mucho trabajo.'],
    ['Pregunta 2: Considera que las funciones estan claramente definidas?', 'No, las funciones no estan claramente definidas. A veces uno hace cosas que no le corresponden y eso genera confusion.'],
    ['Pregunta 3: Como describiria la comunicacion entre los trabajadores?', 'La comunicacion es irregular. A veces se avisan bien, pero otras veces cada uno va por su lado y no se comparte la informacion.'],
    ['Pregunta 4: Se siente motivado para realizar sus actividades? Por que?', 'Si, pero el reconocimiento es poco frecuente. Me gustaria que nos dijeran mas cuando hacemos bien las cosas para sentirnos mas valorados.'],
    ['Pregunta 5: Como se apoyan cuando existe mucho trabajo?', 'Nos apoyamos cuando podemos, pero a veces no se avisan los problemas y eso dificulta el apoyo entre companeros.'],
    ['Pregunta 6: Que valores caracterizan a Maracuya Coffee?', 'El respeto, la honestidad y el compromiso. Somos un equipo que se respeta y se apoya.'],
    ['Pregunta 7: Como describiria el ambiente laboral?', 'El ambiente es bueno, pero puede mejorar. A veces hay tensiones por falta de comunicacion y eso afecta el trabajo.'],
    ['Pregunta 8: Que aspecto considera que deberia mejorar?', 'La comunicacion durante la demanda alta. Necesitamos un protocolo para avisarnos de los problemas y poder apoyarnos mejor.']
  ];
  
  for (const [q, a] of trabajador) {
    await call('text_insert_paragraph', { text: q }, client);
    await delay(50);
    await call('selection_font', { bold: false }, client);
    await delay(50);
    await call('text_insert_paragraph', { text: a }, client);
    await delay(50);
    await call('selection_font', { bold: true }, client);
    await delay(50);
    await call('text_insert_paragraph', { text: '' }, client);
    await delay(30);
  }
  
  // Save
  await call('document_save', {}, client);
  await delay(500);
  
  console.log('\n=== ENTREVISTAS COMPLETADAS ===');
  console.log('Respuestas agregadas en formato parrafo');
  console.log('Total operaciones MCP:', cc);
  
  await client.close();
}

main().catch(e => { console.error('ERROR:', e.message); process.exit(1); });
