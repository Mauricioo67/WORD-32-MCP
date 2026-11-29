import { spawn } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const comando = 'node'
const args = ['src/servidor.js']

const ps = spawn(comando, args, {
  cwd: raiz,
  stdio: ['pipe', 'pipe', 'pipe'],
  env: process.env,
})

let stdout = '', stderr = ''
ps.stdout.on('data', d => (stdout += d.toString()))
ps.stderr.on('data', d => (stderr += d.toString()))
ps.on('error', e => (stderr += 'ERROR_EL_ARRANQUE:' + e.message + '\n'))

// esperar a que el servidor esté listo para escribir
setTimeout(() => {
  try {
    ps.stdin.cork()
    ps.stdin.write(JSON.stringify({ id: 31, command: 'ping', args: {} }) + '\n')
    ps.stdin.uncork()
    ps.stdin.end()
  } catch (e) {
    stderr += 'ERROR_STDIN:' + e.message + '\n'
  }
}, 2000)

ps.on('close', code => {
  console.log('=== SALIDA ESTÁNDAR ===')
  console.log(stdout || '(vacío)')
  console.log('=== SALIDA DE ERROR ===')
  console.log(stderr || '(vacío)')
  console.log('=== CÓDIGO DE SALIDA ===')
  console.log(code)
})

// seguridad: cerrar forzado si tarda demasiado
setTimeout(() => {
  if (ps.exitCode === null && !ps.killed) {
    ps.kill('SIGKILL')
    console.log('=== Tiempo agotado, se mató el proceso ===')
  }
}, 15000)
