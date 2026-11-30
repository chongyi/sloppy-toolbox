import { expect, test } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { cp, mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const root = process.cwd()
const base = '/plugins/route-lab/1.0.0/'
const name = { 'zh-CN': '路由示例', en: 'Route example' }
const manifest = {
  id: 'route-lab', apiVersion: 2, version: '1.0.0', icon: 'example',
  name, description: name, category: [],
}
const registration = { ...manifest, remoteName: 'tool_route_lab', entry: base + 'remoteEntry.js' }
let directory: string

// 编译独立的插件构建，覆盖模块共享、宿主上下文和实际浏览器 history。
test.beforeAll(async () => {
  directory = await mkdtemp(join(tmpdir(), 'toolbox-routing-'))
  await mkdir(join(directory, 'src'))
  await symlink(join(root, 'apps/main-app/node_modules'), join(directory, 'node_modules'), 'dir')
  await cp(join(root, 'tests/fixtures/routing-plugin.tsx'), join(directory, 'src/plugin.tsx'))
  await cp(join(root, 'tools/example-tool/vite.config.ts'), join(directory, 'vite.config.ts'))
  await cp(join(root, 'tools/example-tool/package.json'), join(directory, 'package.json'))
  await writeFile(join(directory, 'tool.json'), JSON.stringify(manifest))
  execFileSync(process.execPath, [join(root, 'node_modules/vite/bin/vite.js'), 'build'], { cwd: directory })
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

test('scoped index, nested parameters, splats, links and browser history', async ({ page }) => {
  await page.goto('/tools/route-lab')
  await expect(page.getByRole('link', { name: 'Index', exact: true })).toHaveAttribute('aria-current', 'page')
  await page.getByRole('link', { name: 'Open project' }).click()
  await expect(page.getByRole('heading', { name: 'Projects layout' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Project a.b' })).toBeVisible()
  await expect(page.locator('output')).toHaveText('/projects/a.b?view=list#row')
  await expect(page.getByRole('link', { name: 'Projects', exact: true })).toHaveAttribute('aria-current', 'page')
  await expect(page.getByRole('link', { name: 'Parent route' })).toHaveAttribute('href', '/tools/route-lab/projects')
  await expect(page.getByRole('link', { name: 'Tool index' })).toHaveAttribute('href', '/tools/route-lab')
  await page.getByRole('button', { name: 'list', exact: true }).click()
  await expect(page).toHaveURL(/\/tools\/route-lab\/projects\/a\.b\?view=grid$/)
  await page.getByRole('button', { name: 'Show file' }).click()
  await expect(page).toHaveURL(/\/tools\/route-lab\/files\/a\/b\?q=x#part$/)
  await expect(page.getByRole('heading', { name: 'File a/b from a.b' })).toBeVisible()
  await page.goBack()
  await expect(page.locator('output')).toHaveText('/projects/a.b?view=grid')
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Project a.b' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('link', { name: 'Open project' })).toBeVisible()
  await page.goForward()
  await page.getByRole('link', { name: 'Parent route' }).click()
  await expect(page.getByRole('heading', { name: 'List', exact: true })).toBeVisible()
})

test('unmatched page leaves recent tools empty', async ({ page }) => {
  await page.goto('/tools/route-lab/unknown')
  await expect(page.getByRole('alert')).toContainText('找不到这个页面')
  const recent = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('sloppy-toolbox.preferences.v1') ?? '{}').recent ?? [],
  )
  expect(recent).toEqual([])
})

test('home plugin owns deep links at its root mount', async ({ page }) => {
  await page.route('**/registry.json', route => route.fulfill({ json: {
    tools: [{ ...registration, id: 'home' }],
  } }))
  await page.goto('/projects/first.txt?view=list#row')
  await expect(page.locator('output')).toHaveText('/projects/first.txt?view=list#row')
  await expect(page.getByRole('link', { name: 'Tool index' })).toHaveAttribute('href', '/')
})

test('legacy routes require both a manifest declaration and an exported page', async ({ page }) => {
  await page.route('**/registry.json', async route => {
    const original = await (await route.fetch()).json()
    const legacy = original.tools.find((tool: { id: string }) => tool.id === 'text-length')
    await route.fulfill({ json: { tools: [{ ...legacy, pages: [{ path: 'documented', name }] }] } })
  })
  const remotes: string[] = []
  page.on('request', request => {
    if (request.url().endsWith('remoteEntry.js')) remotes.push(request.url())
  })
  await page.goto('/tools/text-length')
  await expect(page.getByRole('alert')).toContainText('找不到这个页面')
  expect(remotes).toHaveLength(0)
  await page.goto('/tools/text-length/documented')
  await expect(page.getByRole('alert')).toContainText('找不到这个页面')
  expect(remotes).toHaveLength(1)
})
