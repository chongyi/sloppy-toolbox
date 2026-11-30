import { test } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { cp, mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export function registerTestRemote(
  id: string,
  name: { 'zh-CN': string; en: string },
  fixture: string,
) {
  const root = process.cwd()
  const base = '/plugins/' + id + '/1.0.0/'
  const manifest = {
    id,
    apiVersion: 1,
    version: '1.0.0',
    icon: 'example',
    name,
    description: name,
    category: [],
  }
  const registration = {
    ...manifest,
    remoteName: 'tool_' + id.replaceAll('-', '_'),
    entry: base + 'remoteEntry.js',
  }
  let directory: string

  // 编译独立的插件构建，覆盖模块共享、宿主上下文和实际浏览器 history。
  test.beforeAll(async () => {
    directory = await mkdtemp(join(tmpdir(), 'toolbox-' + id + '-'))
    await mkdir(join(directory, 'src'))
    // Federation writes intermediate files under node_modules. Keep those private to each fixture.
    await mkdir(join(directory, 'node_modules/@sloppy'), { recursive: true })
    for (const dependency of [
      'react',
      'react-dom',
      'vite',
      '@sloppy/plugin-build-kit',
      '@sloppy/tools-dev-sdk',
      '@sloppy/ui-sdk',
    ]) {
      await symlink(
        join(root, 'apps/main-app/node_modules', dependency),
        join(directory, 'node_modules', dependency),
        'dir',
      )
    }
    await cp(join(root, fixture), join(directory, 'src/plugin.tsx'))
    await cp(join(root, 'tools/example-tool/vite.config.ts'), join(directory, 'vite.config.ts'))
    await cp(join(root, 'tools/example-tool/package.json'), join(directory, 'package.json'))
    await writeFile(join(directory, 'tool.json'), JSON.stringify(manifest))
    execFileSync(process.execPath, [join(root, 'node_modules/vite/bin/vite.js'), 'build'], {
      cwd: directory,
    })
  })

  test.afterAll(async () => {
    if (directory) await rm(directory, { recursive: true, force: true })
  })

  test.beforeEach(async ({ page }) => {
    await page.route('**' + base + '**', route => {
      const relative = new URL(route.request().url()).pathname.slice(base.length)
      return route.fulfill({ path: join(directory, 'dist', relative) })
    })
    await page.route('**/registry.json', async route => {
      const response = await route.fetch()
      const registry = await response.json()
      await route.fulfill({ json: { tools: [...registry.tools, registration] } })
    })
  })

  return registration
}
