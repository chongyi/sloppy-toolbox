import { parseArgs } from 'node:util'
import { discoverTools, hostDirectory } from '../packages/plugin-build-kit/src/registry.mjs'
import { startVite } from './vite.mjs'

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    playground: { type: 'boolean' },
    port: { type: 'string' },
    host: { type: 'string' },
  },
})
const selected = values.playground ? (positionals[0] ?? 'example-tool') : undefined
if (positionals.length > (selected ? 1 : 0)) throw new Error('Unexpected tool argument')

const tools = discoverTools(selected)
const hostPort = values.port ?? (selected ? '5270' : '5173')
const env = { ...process.env, VITE_PLAYGROUND_TOOL: selected ?? '' }
const mode = selected ? ['--mode', 'playground'] : []

const children = tools.map(({ directory, port }) =>
  startVite(directory, ['--port', String(port), ...mode], env),
)
const host = startVite(
  hostDirectory,
  ['--port', hostPort, '--host', values.host ?? 'localhost', ...mode],
  env,
)

let closing = false

function stop(exitCode) {
  if (closing) return

  closing = true
  process.exitCode = exitCode
  for (const child of [...children, host]) child.kill('SIGTERM')
}

for (const child of children) {
  child.on('error', error => console.error(error))
  child.on('exit', code => {
    if (!closing && code) console.error(`Remote exited with status ${code}.`)
  })
}

host.on('error', error => {
  console.error(error)
  stop(1)
})
host.on('exit', code => stop(code ?? 1))

process.on('SIGINT', () => stop(0))
process.on('SIGTERM', () => stop(0))
