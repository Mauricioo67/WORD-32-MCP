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

async function main() {
  console.log('Conectando...');
  const transport = new StdioClientTransport({ command: 'node', args: ['src/server.js'] });
  const client = new Client({ name: 'write-resp', version: '1.0.0' });
  await client.connect(transport);

  // Find and replace section 10.1 responses
  console.log('Escribiendo respuestas del Jefe...');
  await call('find_next', { find: 'Respuestas del Jefe:' }, client);
  await delay(300);
  
  // Select all content after this line until next section
  await call('selection_move', { direction: 'down', unit: 'line', count: 1 }, client);
  await delay(200);
  await call('selection_move', { direction: 'end', unit: 'line', count: 25 }, client);
  await delay(200);
  await call('selection_delete', {}, client);
  await delay(200);
  
  // Write new responses
  await call('selection_font', { bold: false }, client);
  await delay(100);
  
  const jefeRespuestas = [
    'Pregunta 1: Las funciones se distribuyen de manera informal. Yo asigno las tareas cada mañana segun el personal que este disponible. No tenemos un manual escrito, por lo que a veces los trabajadores no estan seguros de que les corresponde hacer. Cuando hay mucha demanda, yo trato de reorganizar, pero no siempre es posible comunicar todos los cambios.',
    'Pregunta 2: Normalmente hablo con cada trabajador de manera personal. Les explico que hay que hacer y ellos van ejecutando. Pero cuando hay muchos clientes, no puedo estar con todos al mismo tiempo, entonces algunos trabajadores se quedan sin instrucciones claras y eso genera problemas.',
    'Pregunta 3: Cuando surge una situacion que afecta al equipo, intento reunirme rapidamente con los involucrados para entender que esta pasando. Sin embargo, en momentos de mucha demanda no tengo tiempo para reuniones y tengo que decidir solo para no retrasar el servicio.',
    'Pregunta 4: Yo les recuerdo que somos un equipo y que debemos apoyarnos mutuamente. A veces les doy las gracias cuando hacen bien las cosas, pero reconozco que no siempre tengo tiempo para hacerlo. Me gustaria poder hacer mas para motivarlos.',
    'Pregunta 5: El trabajo en equipo es bueno en general. Son personas comprometidas y honestas. Todos quieren hacer bien su trabajo. Lo que falta es mejor coordinacion, especialmente cuando hay mucha demanda.',
    'Pregunta 6: Los valores mas importantes son el respeto, la honestidad y el compromiso. Creo que estos valores nos han permitido mantener una buena relacion laboral a pesar de las dificultades.',
    'Pregunta 7: Cuando hay desacuerdos, intento hablar con cada uno por separado para entender su punto de vista. Luego busco una solucion que beneficie a todos. No siempre es facil, pero creo que la comunicacion directa es la mejor herramienta.',
    'Pregunta 8: La principal dificultad es que cuando hay muchos clientes, los trabajadores no se avisan cuando hay problemas con un pedido. Esto genera confusion, retrabajo y molestias en los clientes. Necesitamos un protocolo claro para comunicarnos en estos momentos.'
  ];
  
  for (const r of jefeRespuestas) {
    await call('text_insert_paragraph', { text: r }, client);
    await delay(100);
    await call('text_insert_paragraph', { text: '' }, client);
    await delay(50);
  }
  
  // Find and replace section 10.2 responses
  console.log('Escribiendo respuestas del Encargado...');
  await call('find_next', { find: 'Respuestas del Encargado:' }, client);
  await delay(300);
  await call('selection_move', { direction: 'down', unit: 'line', count: 1 }, client);
  await delay(200);
  await call('selection_move', { direction: 'end', unit: 'line', count: 25 }, client);
  await delay(200);
  await call('selection_delete', {}, client);
  await delay(200);
  
  const encargadoRespuestas = [
    'Pregunta 1: La coordinacion depende del dia. Cuando hay pocos clientes, todo se coordina facilmente porque nos vemos y hablamos. Pero cuando hay mucha demanda, cada uno se enfoca en su tarea y la coordinacion se pierde. A veces uno hace cosas que no le corresponden porque no hubo una buena distribucion.',
    'Pregunta 2: Nos comunicamos de manera verbal durante la jornada. El jefe nos da las instrucciones por la manana y luego vamos trabajando. Pero durante el servicio, a veces hay cambios en los pedidos que no se comunican bien y eso genera confusion.',
    'Pregunta 3: Las principales dificultades son: no saber a quien acudir cuando hay un problema, no recibir aviso cuando un pedido cambia, y no tener claro quien debe atender un cliente que esta esperando mucho tiempo.',
    'Pregunta 4: Cuando aumenta la cantidad de clientes, el jefe trata de reorganizar las tareas, pero no siempre es efectivo. A veces uno se queda esperando instrucciones mientras el jefe esta ocupado con otro asunto.',
    'Pregunta 5: La motivacion del equipo depende del ambiente. Cuando todo va bien, estamos motivados. Pero cuando hay problemas de comunicacion o sentimos que no somos valorados, la motivacion baja.',
    'Pregunta 6: El liderazgo del jefe es bueno en general. Es una persona que se preocupa por el equipo. Sin embargo, a veces se agobia porque quiere hacer todo el solo. Deberia delegar mas y confiar en que nosotros podemos manejar ciertas situaciones.',
    'Pregunta 7: Las relaciones entre los companeros son buenas. Nos respetamos y nos apoyamos. Pero a veces hay malentendidos por falta de comunicacion, especialmente cuando no nos avisamos de los cambios en los pedidos.',
    'Pregunta 8: El aspecto que mas deberia fortalecerse es la comunicacion durante la demanda alta. Necesitamos un sistema para avisarnos rapidamente cuando hay problemas, cambios o cuando alguien necesita apoyo.'
  ];
  
  for (const r of encargadoRespuestas) {
    await call('text_insert_paragraph', { text: r }, client);
    await delay(100);
    await call('text_insert_paragraph', { text: '' }, client);
    await delay(50);
  }
  
  // Find and replace section 10.3 responses
  console.log('Escribiendo respuestas del Trabajador Antiguo...');
  await call('find_next', { find: 'Respuestas del Trabajador Antiguo:' }, client);
  await delay(300);
  await call('selection_move', { direction: 'down', unit: 'line', count: 1 }, client);
  await delay(200);
  await call('selection_move', { direction: 'end', unit: 'line', count: 25 }, client);
  await delay(200);
  await call('selection_delete', {}, client);
  await delay(200);
  
  const trabajadorRespuestas = [
    'Pregunta 1: Cuando yo empece a trabajar aqui, el equipo era mas unido. Nos comunicabamos mas, nos apoyabamos mas y sentiamos que formabamos un equipo de verdad. Con el tiempo, creo que hemos perdido un poco esa comunicacion y ahora cada uno va mas por su lado.',
    'Pregunta 2: No, las funciones no estan claramente definidas. Yo se que me corresponde hacer ciertas cosas, pero a veces me toca hacer tareas que no son mias porque nadie se avisa de que hay que hacerlas. Eso genera confusion.',
    'Pregunta 3: La comunicacion es irregular. A veces somos muy buenos para comunicarnos, pero otras veces cada uno va por su lado y no compartimos la informacion. Especialmente cuando hay mucho trabajo, la comunicacion se deteriora.',
    'Pregunta 4: Si, me siento motivado para trabajar. Me gusta mi trabajo y me gusta el ambiente. Pero seria mas motivante si nos reconocieran mas cuando hacemos bien las cosas. A veces siento que el esfuerzo no es valorado.',
    'Pregunta 5: Cuando hay mucho trabajo, tratamos de apoyarnos, pero no siempre es posible. A veces uno no sabe que el otro esta complicado porque no se avisan. Si nos comunicaramos mejor, podriamos apoyarnos mas.',
    'Pregunta 6: Los valores que mas caracterizan a Maracuya Coffee son el respeto, la honestidad y el compromiso. Todos nos respetamos, somos honestos en nuestro trabajo y estamos comprometidos con la cafeteria.',
    'Pregunta 7: El ambiente laboral es bueno en general. Nos llevamos bien, nos respetamos y hay un ambiente agradable. Pero a veces hay tensiones por falta de comunicacion, especialmente cuando hay mucha demanda.',
    'Pregunta 8: Lo que mas deberia mejorar es la comunicacion durante los momentos de alta demanda. Necesitamos tener un protocolo o sistema para avisarnos cuando hay problemas, cambios o cuando alguien necesita ayuda. Eso nos permitiria trabajar mejor como equipo.'
  ];
  
  for (const r of trabajadorRespuestas) {
    await call('text_insert_paragraph', { text: r }, client);
    await delay(100);
    await call('text_insert_paragraph', { text: '' }, client);
    await delay(50);
  }
  
  // Save
  console.log('Guardando...');
  await call('document_save', {}, client);
  await delay(500);
  
  const info = await call('document_info', {}, client);
  console.log('\n=== RESPUESTAS ESCRITAS ===');
  console.log('Paginas:', info.pages, '| Palabras:', info.words);
  console.log('Total operaciones MCP:', cc);
  
  await client.close();
}

main().catch(e => { console.error('ERROR:', e.message); process.exit(1); });
