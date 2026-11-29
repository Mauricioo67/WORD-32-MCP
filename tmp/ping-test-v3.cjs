const { spawn } = require('node:child_process');

const child = spawn('node', ['src/servidor.js'], {
  cwd: process.cwd(),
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
  console.error('ERROR_PROCESO:', err);
  process.exit(1);
});

child.on('close', (code) => {
  console.log('CERRADO_CON_CODE:', code);
  console.log('STDERR_FINAL:', stderrData.join(''));
  console.log('STDOUT_COMPLETO:', stdoutData.join(''));
  process.exit(code ?? 1);
});

setTimeout(() => {
  const msg = JSON.stringify({ id: 1, command: 'ping', args: {} }) + '\n';
  child.stdin.write(msg);
  console.log('ESCRITO_PING');
}, 2000);

setTimeout(() => {
  child.kill();
  console.log('MATADO');
}, 6000);
