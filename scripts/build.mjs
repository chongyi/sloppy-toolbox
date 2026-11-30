import { cp } from 'node:fs/promises'
import { join } from 'node:path'
import {
  discoverTools,
  hostDirectory,
  workspace,
} from '../packages/plugin-build-kit/src/registry.mjs'
import { completion, startVite } from './vite.mjs'

const tools = discoverTools()
const output = join(workspace, 'dist')

await Promise.all([
  completion(startVite(hostDirectory, ['build', '--outDir', output, '--emptyOutDir'])),
  ...tools.map(({ directory }) => completion(startVite(directory, ['build']))),
])

// 宿主构建会清空输出目录，所有构建完成后再把插件复制到注册表引用的版本目录。
await Promise.all(
  tools.map(({ directory, base }) =>
    cp(join(directory, 'dist'), join(output, base), { recursive: true }),
  ),
)

console.log(`Built the host and ${tools.length} tool plugins in dist/.`)
