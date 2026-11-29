import { spawn } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const raiz = path.resolve(__dirname, '..')

const proc = spawn('node', ['src/servidor.js'], {
  cwd: raiz,
  stdio: ['pipe', 'pipe', 'pipe'],
  env: process.env,
})

let stdout = ''
let stderr = ''

proc.stdout.on('data', (chunk) => {
  stdout += chunk.toString()
  console.log('STDOUT:', chunk.toString().trim())
})

proc.stderr.on('data', (chunk) => {
  stderr += chunk.toString()
  console.error('STDERR:', chunk.toString().trim())
})

proc.on('error', (err) => {
  console.error('ERROR_PROCESO:', err)
  process.exit(1)
})

proc.on('close', (code) => {
  console.log('PROCESO_CERRADO', code)
  console.log('STDERR_TOTAL:', stderr)
  process.exit(code ?? 1)
})

// Esperar un poco para que el servidor esté listo
await new Promise((r) => setTimeout(r, 2000))

proc.stdin.write('{"id":1,"command":"ping","args":{}}\n')
proc.stdin.end()
console.log('ESCRITO_PING')
