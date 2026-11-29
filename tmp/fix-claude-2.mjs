// Reubica la entrada word: de projects["C:/Users/HP"].mcpServers (scope de
// proyecto) a mcpServers raiz (scope usuario, vale para cualquier directorio).
// Documentacion: user-level MCP en ~/.claude.json -> clave mcpServers raiz.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ruta = path.join(os.homedir(), '.claude.json');
const cfg = JSON.parse(fs.readFileSync(ruta, 'utf8'));

const entrada = {
  command: 'node',
  args: ['C:\\Users\\HP\\Downloads\\mcp\\word-mcp\\src\\servidor.js'],
};

// 1) Scope de proyecto: se deja como estaba (vacio), como antes de la edicion.
const proyecto = cfg.projects && cfg.projects['C:/Users/HP'];
if (proyecto && proyecto.mcpServers && proyecto.mcpServers.word) {
  delete proyecto.mcpServers.word;
}

// 2) Scope usuario: la entrada word en la raiz.
cfg.mcpServers = { ...(cfg.mcpServers || {}), word: entrada };

fs.writeFileSync(ruta, JSON.stringify(cfg, null, 2) + '\n');

const verif = JSON.parse(fs.readFileSync(ruta, 'utf8'));
console.log('mcpServers raiz ->', JSON.stringify(verif.mcpServers));
console.log(
  'proyecto C:/Users/HP ->',
  JSON.stringify(verif.projects['C:/Users/HP'].mcpServers)
);
console.log('backup previo:', fs.existsSync(ruta + '.bak-antes-word-mcp'));