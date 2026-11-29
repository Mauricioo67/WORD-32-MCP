import { createConnection } from 'node:net'
import { setTimeout } from 'node:timers/promises'
import process from 'node:process'

const HOST = '127.0.0.1'
const PUERTO = 27865

const msgs = [
  JSON.stringify({ id: 501, command: 'ping', args: {} }) + '\n',
  JSON.stringify({ id: 502, command: 'health', args: {} }) + '\n'
]

let buf = ''

const conn = createConnection({ host: HOST, port: PUERTO }, () => {
  console.log('[CONECTADO]')
})

conn.on('data', (chunk) => {
  buf += chunk.toString()
  const lines = buf.split('\n')
  buf = lines.pop() ?? ''
  for (const line of lines) {
    if (line.trim()) console.log('[RESPUESTA]', line)
  }
})

conn.on('error', (err) => {
  console.error('[ERROR_CONEXION]', err.message)
  process.exit(1)
})

await setTimeout(2000, 0)

for (const msg of msgs) {
  conn.write(msg)
  console.log('[ENVIADO]', msg.trim())
  await setTimeout(800, 0)
}

await setTimeout(2500, 0)
conn.end()
console.log('[CERRADO]')
await setTimeout(1500, 0)
console.log('[FIN]')
process.exit(0)
