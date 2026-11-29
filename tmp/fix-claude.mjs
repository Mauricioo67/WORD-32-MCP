// Añade el servidor word a mcpServers de ~/.claude.json (estaba vacio).
// Edicion por sustitucion puntual: no reformatea el resto del archivo.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ruta = path.join(os.homedir(), '.claude.json');
const original = fs.readFileSync(ruta, 'utf8');

if (original.includes('"word"')) {
  console.log('YA_EXISTIA: la entrada word ya esta en .claude.json');
  process.exit(0);
}

const vacio = '"mcpServers": {}';
const ocurrencias = original.split(vacio).length - 1;
if (ocurrencias !== 1) {
  console.log('BLOCKED: mcpServers vacio encontrado', ocurrencias, 'veces');
  process.exit(1);
}

const entrada = [
  '"mcpServers": {',
  '    "word": {',
  '      "command": "node",',
  '      "args": ["C:\\\\Users\\\\HP\\\\Downloads\\\\mcp\\\\word-mcp\\\\src\\\\servidor.js"]',
  '    }',
  '  }',
].join('\n  ');

const cambiado = original.replace(vacio, entrada);
JSON.parse(cambiado); // valida que sigue siendo JSON valido
fs.copyFileSync(ruta, ruta + '.bak-antes-word-mcp'); // copia de seguridad
fs.writeFileSync(ruta, cambiado);

const cfg = JSON.parse(fs.readFileSync(ruta, 'utf8'));
console.log('ANADIDO ->', JSON.stringify(cfg.mcpServers.word));
console.log('backup en:', ruta + '.bak-antes-word-mcp');