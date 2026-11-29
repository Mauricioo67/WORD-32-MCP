#!/usr/bin/env node
import { spawn } from 'node:child_process'
import process from 'node:process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const raiz = path.resolve(__dirname, '..')

const servidor = spawn('node', ['src/servidor.js'], {
  cwd: raiz,
  stdio: ['pipe', 'pipe', 'pipe'],
  env: process.env,
})

let stdout = ''
let stderr = ''
servidor.stdout.on('data', chunk => {
  stdout += chunk.toString()
})
servidor.stderr.on('data', chunk => {
  stderr += chunk.toString()
})

servidor.on('error', err => {
  console.error('No se pudo iniciar el servidor:', err)
  process.exit(1)
})

// Escribir el comando ping por stdin después de esperar a que el servidor esté listo
setTimeout(() => {
  try {
    servidor.stdin.cork()
    servidor.stdin.write(JSON.stringify({ id: 1, command: 'ping', args: {} }) + '\n')
    servidor.stdin.uncork()
    servidor.stdin.end()
  } catch (err) {
    console.error('Error al escribir en stdin:', err)
    process.exit(1)
  }
}, 3000)

servidor.on('close', code => {
  console.log('=== SALIDA DEL SERVIDOR ===')
  console.log(stdout)
  if (stderr) {
    console.log('=== ERRORES DEL SERVIDOR ===')
    console.log(stderr)
  }
  console.log('=== CÓDIGO DE SALIDA ===')
  console.log(code)
  process.exit(code ?? 0)
})

// Seguridad: matar el servidor si tarda demasiado
setTimeout(() => {
  if (servidor.exitCode === null && !servidor.killed) {
    servidor.kill('SIGKILL')
    console.log('El servidor no respondió a tiempo y fue terminado.')
    process.exit(2)
  }
}, 12000)
