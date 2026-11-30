import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'

const require = createRequire(import.meta.url)
const cli = join(dirname(require.resolve('vite/package.json')), 'bin/vite.js')

export function startVite(directory, args, env = process.env) {
  return spawn(process.execPath, [cli, ...args], { cwd: directory, env, stdio: 'inherit' })
}

export function completion(child) {
  return new Promise((resolve, reject) => {
    child.once('error', reject)
    child.once('exit', (code, signal) => {
      if (code === 0) resolve()
      else reject(new Error(`Vite stopped (${signal ?? code})`))
    })
  })
}
