// Sonda de tiempos: mide cada comando contra word_server.ps1 real.
import { spawn } from 'node:child_process';

const PS = 'C:\\Windows\\SysWOW64\\WindowsPowerShell\\v1.0\\powershell.exe';
const ps = spawn(PS, ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', 'powershell/word_server.ps1'], {
  stdio: ['pipe', 'pipe', 'pipe'],
});

const cmds = [
  ['launch', { visible: false }],
  ['document_create', {}],
  ['table_insert', { rows: 3, cols: 3, style: 'Table Grid' }],
  ['style_list', {}],
  ['style_apply', { style: 'Heading 1' }],
  ['style_apply', { style: 'Estilo inexistente XYZ' }],
  ['quit', {}],
];

let i = 0;
let buf = '';
const enviar = () => {
  if (i >= cmds.length) return;
  ps._t = Date.now();
  ps.stdin.write(JSON.stringify({ id: i + 1, command: cmds[i][0], args: cmds[i][1] }) + '\n');
};

ps.stdout.on('data', (d) => {
  buf += d;
  let idx;
  while ((idx = buf.indexOf('\n')) !== -1) {
    const linea = buf.slice(0, idx).trim();
    buf = buf.slice(idx + 1);
    if (!linea.startsWith('{')) continue;
    const ms = Date.now() - (ps._t || Date.now());
    console.log(String(ms).padStart(6) + ' ms  ' + cmds[i][0].padEnd(14) + ' ' + linea.slice(0, 90));
    i++;
    if (i >= cmds.length) {
      ps.stdin.end();
      return;
    }
    enviar();
  }
});
ps.stderr.on('data', () => {});

enviar();
setTimeout(() => {
  console.log('TIMEOUT GLOBAL en ' + (cmds[i] ? cmds[i][0] : '?'));
  ps.kill();
  process.exit(2);
}, 120000);