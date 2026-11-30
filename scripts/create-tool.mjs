import { mkdir, open, rmdir, unlink } from 'node:fs/promises'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

const workspaceRoot = fileURLToPath(new URL('../', import.meta.url))
const toolId = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/
const json = value => JSON.stringify(value, null, 2) + '\n'

const viteConfig = `import { defineToolConfig } from '@sloppy/plugin-build-kit'

export default defineToolConfig(import.meta.url)
`

const langIndex = `import { createToolI18n } from '@sloppy/tools-dev-sdk'
import zhCN from './zh-cn'
import en from './en'

export const { useI18n } = createToolI18n({
  defaultLocale: 'zh-CN',
  messages: { 'zh-CN': zhCN, en },
})
`

const plugin = `import { defineTool, useToolHost } from '@sloppy/tools-dev-sdk'
import { ToolHeader } from '@sloppy/ui-sdk'
import { useI18n } from './lang'

function Page() {
  const { tool } = useToolHost()
  const { locale } = useI18n()
  return (
    <section className="tool-page">
      <ToolHeader icon={tool.icon} title={tool.name[locale]} description={tool.description[locale]} />
    </section>
  )
}

export default defineTool(Page)
`

/** 在现有工作区中创建一个可以直接交给 playground 的单页工具包。 */
export async function createTool(id, { zh, en, root = workspaceRoot } = {}) {
  if (typeof id !== 'string' || !toolId.test(id)) {
    throw new Error('工具 ID 须以小写字母开头，可使用小写字母、数字和分隔词语的短横线。')
  }
  const english = en?.trim() || id.split('-').map(word => word[0].toUpperCase() + word.slice(1)).join(' ')
  const manifest = {
    id, version: '1.0.0', apiVersion: 1,
    name: { 'zh-CN': zh?.trim() || english, en: english },
    description: { 'zh-CN': '', en: '' },
    icon: 'tool',
    category: [],
  }
  const metadata = {
    name: '@sloppy/tool-' + id,
    version: manifest.version,
    private: true,
    type: 'module',
    scripts: { build: 'vite build' },
    dependencies: {
      '@sloppy/tools-dev-sdk': 'workspace:*',
      '@sloppy/ui-sdk': 'workspace:*',
      react: 'catalog:',
    },
    devDependencies: { '@sloppy/plugin-build-kit': 'workspace:*', vite: 'catalog:' },
  }

  const tools = join(root, 'tools')
  const destination = join(tools, id)
  await mkdir(tools, { recursive: true })

  // 先独占新目录。即使两个命令同时创建同一个 ID，失败一方也不会进入写入或清理。
  try {
    await mkdir(destination)
  } catch (error) {
    if (error.code === 'EEXIST') throw new Error('工具路径已存在：' + destination)
    throw error
  }

  const directories = [destination]
  const files = []
  try {
    const source = join(destination, 'src')
    await mkdir(source)
    directories.push(source)
    const lang = join(source, 'lang')
    await mkdir(lang)
    directories.push(lang)
    for (const [path, contents] of [
      [join(source, 'plugin.tsx'), plugin],
      [join(lang, 'zh-cn.ts'), 'export default {} as const\n'],
      [join(lang, 'en.ts'), 'export default {} as const\n'],
      [join(lang, 'index.ts'), langIndex],
      [join(destination, 'vite.config.ts'), viteConfig],
      [join(destination, 'package.json'), json(metadata)],
      [join(destination, 'tool.json'), json(manifest)],
    ]) {
      const file = await open(path, 'wx')
      files.push(path)
      try {
        await file.writeFile(contents)
      } finally {
        await file.close()
      }
    }
  } catch (error) {
    // 只撤销本次创建的文件和空目录，保留同时写入的其他内容。
    for (const file of files.reverse()) await unlink(file).catch(() => {})
    for (const directory of directories.reverse()) await rmdir(directory).catch(() => {})
    throw error
  }
  return destination
}

if (import.meta.main) {
  try {
    const { values, positionals } = parseArgs({
      allowPositionals: true,
      options: { zh: { type: 'string' }, en: { type: 'string' } },
    })
    if (positionals.length !== 1) {
      throw new Error('用法：node scripts/create-tool.mjs <id> [--zh <名称>] [--en <名称>]')
    }
    const destination = await createTool(positionals[0], values)
    console.log('已创建 ' + relative(workspaceRoot, destination))
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
