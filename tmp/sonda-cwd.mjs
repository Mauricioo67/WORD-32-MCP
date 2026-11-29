// Verifica que el servidor arranca desde cualquier directorio de trabajo:
// lanza src/servidor.js con cwd = C:\ y hace el handshake MCP a mano.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SERVIDOR = path.join(__dirname, '..', 'src', 'servidor.js');

const hijo = spawn(process.execPath, [SERVIDOR], {
  cwd: 'C:\\',
  stdio: ['pipe', 'pipe', 'pipe'],
});

let buf = '';
let resuelto = false;
const pendientes = new Map();

hijo.stdout.on('data', (d) => {
  buf += d;
  let idx;
  while ((idx = buf.indexOf('\n')) !== -1) {
    const linea = buf.slice(0, idx).trim();
    buf = buf.slice(idx + 1);
    if (!linea) continue;
    let msg;
    try {
      msg = JSON.parse(linea);
    } catch {
      continue;
    }
    if (msg.id !== undefined && pendientes.has(msg.id)) {
      pendientes.get(msg.id)(msg);
      pendientes.delete(msg.id);
    }
  }
});

let err = '';
hijo.stderr.on('data', (d) => { err += d; });

const enviar = (obj) => hijo.stdin.write(JSON.stringify(obj) + '\n');
const pedir = (id, method, params) =>
  new Promise((resolver, rechazar) => {
    const t = setTimeout(() => rechazar(new Error(`sin respuesta de ${method}`)), 15000);
    pendientes.set(id, (msg) => { clearTimeout(t); resolver(msg); });
    enviar({ jsonrpc: '2.0', id, method, params });
  });

try {
  const init = await pedir(1, 'initialize', {
    protocolVersion: '2024-11-05',
    capabilities: {},
    clientInfo: { name: 'sonda-cwd', version: '1.0.0' },
  });
  console.log('initialize:', init.result?.serverInfo?.name ?? JSON.stringify(init).slice(0, 120));
  enviar({ jsonrpc: '2.0', method: 'notifications/initialized' });

  const lista = await pedir(2, 'tools/list', {});
  console.log('herramientas:', lista.result?.tools?.length);
  resuelto = init.result !== undefined && lista.result?.tools?.length === 129;
  console.log(resuelto ? 'CWD_INDEPENDIENTE: OK' : 'CWD_INDEPENDIENTE: FALLO');
} catch (e) {
  console.log('ERROR:', e.message);
  if (err) console.log('STDERR:', err.slice(0, 500));
} finally {
  hijo.kill();
  process.exit(resuelto ? 0 : 1);
}