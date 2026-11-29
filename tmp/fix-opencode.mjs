// Actualiza la ruta del servidor word en opencode.json: src\server.js -> src\servidor.js
// Ignora cuántas barras invertidas tenga el JSON: preserva el formato original.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ruta = path.join(os.homedir(), '.config', 'opencode', 'opencode.json');
const original = fs.readFileSync(ruta, 'utf8');
const cambiado = original.replace(/src(\\+)server\.js/g, 'src$1servidor.js');

if (cambiado === original) {
  console.log('SIN_CAMBIOS: no se encontro src\\server.js');
  console.log('contiene server.js:', original.includes('server.js'));
  process.exit(1);
}

JSON.parse(cambiado); // valida que sigue siendo JSON valido
fs.writeFileSync(ruta, cambiado);

const cfg = JSON.parse(fs.readFileSync(ruta, 'utf8'));
console.log('ACTUALIZADO ->', cfg.mcp['word-mcp'].command[1]);
console.log('enabled:', cfg.mcp['word-mcp'].enabled);