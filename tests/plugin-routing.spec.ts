import { expect, test } from '@playwright/test'
import { registerTestRemote } from './fixtures/test-remote'

const name = { 'zh-CN': '路由示例', en: 'Route example' }
const registration = registerTestRemote('route-lab', name, 'tests/fixtures/routing-plugin.tsx')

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

test('a home manifest without an API version or page list supports deep links', async ({ page }) => {
  await page.route('**/registry.json', route => route.fulfill({ json: {
    tools: [{ ...registration, id: 'home', apiVersion: undefined }],
  } }))
  await page.goto('/projects/first.txt?view=list#row')
  await expect(page.locator('output')).toHaveText('/projects/first.txt?view=list#row')
  await expect(page.getByRole('link', { name: 'Tool index' })).toHaveAttribute('href', '/')
})

test('a pages plugin defines its routes independently of breadcrumb labels', async ({ page }) => {
  await page.route('**/registry.json', async route => {
    const original = await (await route.fetch()).json()
    const tool = original.tools.find((entry: { id: string }) => entry.id === 'text-length')
    await route.fulfill({ json: { tools: [{ ...tool, pages: [{ path: 'documented', name }] }] } })
  })
  await page.goto('/tools/text-length')
  await expect(page.getByLabel('输入文本')).toBeVisible()
  await page.goto('/tools/text-length/documented')
  await expect(page.getByRole('alert')).toContainText('找不到这个页面')
})
