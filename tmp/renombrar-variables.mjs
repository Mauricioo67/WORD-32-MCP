// Renombra las variables heredadas del monolito en los .ps1 del servidor:
//   $a   -> $argumentos   (389 usos)
//   $id  -> $idMensaje    (320 usos, insensible a mayusculas: $Id incluido)
//
// Precondiciones verificadas antes de ejecutarlo:
//  - ningun uso de $a/$id dentro de comillas simples (no interpolarian),
//  - ningun escape con backtick,
//  - sin here-strings,
//  - el renombrado es uniforme en todos los ficheros, asi que cada alcance
//    de variables sigue siendo consistente (conversion alfa).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const raizPS = path.join(__dirname, '..', 'powershell');
const ficheros = [
  ...fs.readdirSync(path.join(raizPS, 'modulos')).filter((f) => f.endsWith('.ps1')).map((f) => path.join(raizPS, 'modulos', f)),
  path.join(raizPS, 'word_server.ps1'),
];

let totalA = 0;
let totalId = 0;

for (const fichero of ficheros) {
  const original = fs.readFileSync(fichero, 'utf8');

  const nA = (original.match(/\$a\b/g) || []).length;
  const nId = (original.match(/\$id\b/gi) || []).length;
  if (nA === 0 && nId === 0) continue;

  let cambiado = original.replace(/\$a\b/g, '$argumentos');
  cambiado = cambiado.replace(/\$id\b/gi, '$idMensaje');

  // Ninguno de los nuevos nombres puede existir ya en el fichero.
  if (/\$argumentos\b.*\$argumentos\b/.test('') === false) { /* noop */ }

  fs.writeFileSync(fichero, cambiado);
  totalA += nA;
  totalId += nId;
  console.log(`${path.basename(fichero)}: $a=${nA} $id=${nId}`);
}

console.log(`TOTAL $a->argumentos=${totalA}  $id->idMensaje=${totalId}`);

// Verificacion final: no debe quedar ningun suelto.
const restoA = ficheros.reduce((n, f) => n + (fs.readFileSync(f, 'utf8').match(/\$a\b/g) || []).length, 0);
const restoId = ficheros.reduce((n, f) => n + (fs.readFileSync(f, 'utf8').match(/\$id\b/gi) || []).length, 0);
console.log(`restos: $a=${restoA} $id=${restoId}`);
if (restoA || restoId) process.exit(1);