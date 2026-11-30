import { randomUUID } from 'node:crypto'
import { mkdir, open, readFile, rename, unlink, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { discoverTools, registry } from '../packages/plugin-build-kit/src/registry.mjs'

const { values } = parseArgs({
  options: {
    add: { type: 'string' },
    output: { type: 'string' },
  },
})
if (values.add && !values.output) {
  throw new Error('--add needs --output pointing to an existing registry')
}

/** 生成全量注册表，或在发布单个工具时保留文件中其他工具的现有版本和顺序。 */
async function contents(file) {
  const incoming = registry(discoverTools(values.add))
  if (!values.add) return incoming

  const current = JSON.parse(await readFile(file, 'utf8'))
  if (!Array.isArray(current.tools)) throw new Error('Invalid registry')

  const updated = incoming.tools[0]
  const exists = current.tools.some(tool => tool.id === updated.id)
  return {
    ...current,
    tools: exists
      ? current.tools.map(tool => (tool.id === updated.id ? updated : tool))
      : [...current.tools, updated],
  }
}

if (!values.output) {
  process.stdout.write(JSON.stringify(await contents(), null, 2) + '\n')
} else {
  const file = resolve(values.output)
  await mkdir(dirname(file), { recursive: true })

  // 锁覆盖读取、合并和写入，避免两个发布进程覆盖彼此刚更新的工具。
  const lockPath = file + '.lock'
  const lock = await open(lockPath, 'wx').catch(error => {
    if (error.code === 'EEXIST') {
      throw new Error(`Registry is locked. Retry after the publisher finishes: ${lockPath}`)
    }
    throw error
  })

  const temporary = file + '.' + randomUUID() + '.tmp'
  try {
    await lock.writeFile(String(process.pid))
    const data = await contents(file)

    // 临时文件与目标文件位于同一目录，重命名时读取方只会看到完整的注册表。
    await writeFile(temporary, JSON.stringify(data, null, 2) + '\n')
    await rename(temporary, file)
  } finally {
    await lock.close()
    await unlink(lockPath)
    await unlink(temporary).catch(error => {
      if (error.code !== 'ENOENT') throw error
    })
  }
}
