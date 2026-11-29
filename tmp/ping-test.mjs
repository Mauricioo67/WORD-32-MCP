/** @type {import('node:test').TestContext} */
export default {
  name: 'servidor-arranque',
  run ({ test }) {
    test('el servidor responde ping vía stdio', async () => {
      const { execSync } = await import('node:child_process')
      const { writeFileSync, readFileSync, unlinkSync } = await import('node:fs')
      const { join } = await import('node:path')

      const proyecto = join('C:', 'Users', 'HP', 'Downloads', 'mcp', 'word-mcp')
      const entrada = join(proyecto, 'tmp', 'ping-in.jsonl')
      const salida = join(proyecto, 'tmp', 'ping-out.jsonl')

      writeFileSync(entrada, JSON.stringify({ id: 1, command: 'ping', args: {} }) + '\n')

      const proceso = execSync('node src/servidor.js < ' + entrada + ' > ' + salida, { cwd: proyecto, timeout: 10_000, encoding: 'utf8' })
      unlinkSync(entrada); unlinkSync(salida)

      const linea = (() => {
        const lines = salida.split('\n').filter(Boolean)
        return lines.find(l => l.includes('"id":1'))
      })()

      if (!linea) throw new Error('sin respuesta del servidor')
      const json = JSON.parse(linea)
      if (json.ok !== true) throw new Error('respuesta no ok: ' + linea)
      if (json.data.pong !== true) throw new Error('pong no presente: ' + linea)
    })
  }
}
