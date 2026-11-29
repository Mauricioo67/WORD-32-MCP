const { spawn } = require('node:child_process');
const path = require('node:path');
const { fileURLToPath } = require('node:url');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const cwd = __dirname;

const child = spawn('node', ['src/servidor.js'], {
  cwd,
  stdio: ['pipe', 'pipe', 'pipe'],
});

const stdoutData = [];
const stderrData = [];

child.stdout.on('data', (data) => {
  stdoutData.push(data.toString());
  console.log('STDOUT:', data.toString().trim());
});

child.stderr.on('data', (data) => {
  stderrData.push(data.toString());
  console.log('STDERR:', data.toString().trim());
});

child.on('error', (err) => {
  console.error('ERROR_PROceso:', err);
  process.exit(1);
});

child.on('close', (code) => {
  console.log('CERRO_CON_CODE:', code);
  console.log('STDERR_FINAL:', stderrData.join(''));
  process.exit(code ?? 1);
});

// Esperar un poco para que el servidor esté listo
setTimeout(() => {
  const msg = JSON.stringify({ id: 1, command: 'ping', args: {} }) + '\n';
  child.stdin.write(msg);
  console.log('ESCRITO_PING');
  setTimeout(() => {
    child.stdin.end();
    console.log('CERRADO_STDIN');
  }, 1000);
}, 2000);
