import { expect, test } from '@playwright/test'

test('language changes reach the active page and subsequently loaded tools', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: '工具工作台' })).toBeVisible()
  await page.getByRole('button', { name: /切换语言/ }).click()
  await page.getByRole('menuitemradio', { name: 'English' }).click()
  await expect(page.getByRole('heading', { name: 'Tool workspace' })).toBeVisible()

  const nav = page.getByRole('navigation', { name: 'Tool navigation' })
  await nav.getByRole('link', { name: 'Hash tools' }).click()
  await expect(page.getByRole('button', { name: 'Calculate digest' })).toBeVisible()
  await nav.getByRole('link', { name: 'Text length' }).click()
  await page.getByRole('textbox', { name: 'Input text' }).fill('你好')
  await page.getByRole('button', { name: /Change language/ }).click()
  await page.getByRole('menuitemradio', { name: '简体中文' }).click()
  await expect(page.getByRole('textbox', { name: '输入文本' })).toHaveValue('你好')
  await expect(page.getByRole('term').filter({ hasText: '可见字符' })).toBeVisible()
})

test('directory filtering, collections, recent visits and stars', async ({ page }) => {
  const entries: string[] = []
  page.on('request', request => {
    if (request.url().endsWith('/remoteEntry.js')) entries.push(request.url())
  })

  await page.goto('/')
  const cards = page.getByRole('article')
  await expect(cards).toHaveCount(4)
  expect(entries).toHaveLength(1)
  expect(entries[0]).toContain('/plugins/home/')

  await page.keyboard.press('/')
  const search = page.getByRole('textbox', { name: /搜索工具/ })
  await expect(search).toBeFocused()
  await search.fill('bcrypt')
  await expect(cards).toHaveCount(1)
  await expect(cards).toContainText('哈希工具')

  await search.fill('Base64')
  await expect(cards).toHaveCount(1)
  await cards.getByRole('button', { name: /标星/ }).click()
  await page.getByRole('tab', { name: /已标星/ }).click()
  await expect(cards).toHaveCount(1)
  await cards.getByRole('link').click()
  await expect(page.getByLabel('UTF-8 文本', { exact: true })).toBeVisible()

  await page.goBack()
  await page.getByRole('tab', { name: /最近使用/ }).click()
  await expect(cards).toHaveCount(1)
  await page.reload()
  await page.getByRole('tab', { name: /已标星/ }).click()
  await expect(cards).toHaveCount(1)

  await page.getByRole('button', { name: '下一个专题' }).click()
  await page.getByRole('button', { name: '浏览专题' }).click()
  await expect(cards).toHaveCount(2)

  await page.getByRole('button', { name: '清除筛选' }).click()
  await page.getByRole('button', { name: '筛选', exact: true }).click()
  await page.getByRole('combobox', { name: '处理对象', exact: true }).click()
  await page.getByRole('option', { name: '密码', exact: true }).click()
  await expect(cards).toHaveCount(1)
  await expect(cards).toContainText('哈希工具')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('combobox', { name: '处理对象', exact: true })).toBeHidden()
})

test('edition of catalog changes topics independently of navigation', async ({ page }) => {
  await page.route('**/catalog.json', async route => {
    const response = await route.fetch()
    const catalog = await response.json()
    catalog.topics[0].name['zh-CN'] = '精选编码'
    catalog.topics[0].tools = ['base64']
    await route.fulfill({ json: catalog })
  })

  await page.goto('/')
  await expect(page.getByRole('heading', { name: '精选编码' })).toBeVisible()
  await page.getByRole('button', { name: '浏览专题' }).click()
  await expect(page.getByRole('article')).toHaveCount(1)
  await expect(
    page.getByRole('navigation', { name: '工具导航' }).getByRole('link', { name: '哈希工具' }),
  ).toBeVisible()
})

test('deep links expand three nested categories and retain mobile navigation', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.route('**/registry.json', async route => {
    const response = await route.fetch()
    const registry = await response.json()
    registry.tools
      .find((tool: { id: string }) => tool.id === 'hash')
      .category.push({
        id: 'digests',
        name: { 'zh-CN': '散列算法', en: 'Hashing' },
      })
    await route.fulfill({ json: registry })
  })

  await page.goto('/tools/hash/password')
  const crumbs = page.getByRole('navigation', { name: '面包屑' })
  const nav = page.getByRole('navigation', { name: '工具导航' })
  await expect(crumbs).toContainText('密码哈希')
  await expect(nav.getByRole('link')).toHaveCount(1)
  await expect(nav.locator('[aria-current="page"]')).toHaveCount(0)
  await page.getByRole('button', { name: '标星工具', exact: true }).click()
  await expect(nav.getByRole('link', { name: '哈希工具' })).toHaveAttribute('aria-current', 'page')
  await nav.getByRole('link', { name: '主页' }).click()
  await expect(nav.getByRole('link', { name: '主页' })).toHaveAttribute('aria-current', 'page')

  await page.goBack()
  await expect(crumbs).toContainText('密码哈希')
  await page.setViewportSize({ width: 1280, height: 800 })
  await expect(crumbs).toContainText('散列算法')
  await expect(nav.getByRole('button', { name: '散列算法' })).toHaveAttribute('aria-expanded', 'true')
})

test('incompatible and missing remotes leave the shell usable', async ({ page, request }) => {
  expect((await request.get('/plugins/base64/missing/remoteEntry.js')).status()).toBe(404)

  await page.route('**/registry.json', async route => {
    const response = await route.fetch()
    const registry = await response.json()
    registry.tools.find((tool: { id: string }) => tool.id === 'text-length').apiVersion = 999
    registry.tools.push({ id: 'broken-listing', category: null })
    await route.fulfill({ json: registry })
  })

  await page.goto('/tools/text-length')
  await expect(page.getByRole('alert')).toContainText('此工具需要其他版本的宿主')

  await page.route('**/plugins/base64/**/remoteEntry.js', route =>
    route.fulfill({ status: 404, body: '' }),
  )
  const nav = page.getByRole('navigation', { name: '工具导航' })
  await nav.getByRole('link', { name: 'Base64 编解码' }).click()
  await expect(page.getByRole('alert')).toContainText('工具加载失败')

  await page.unroute('**/plugins/base64/**/remoteEntry.js')
  await page.getByRole('button', { name: '重试' }).click()
  await expect(page.getByLabel('UTF-8 文本', { exact: true })).toBeVisible()
  await nav.getByRole('link', { name: '主页' }).click()
  await expect(page.getByRole('article')).toHaveCount(4)
})

test('the toolbar and home tabs support keyboard-only navigation', async ({ page }) => {
  await page.goto('/')
  const toggle = page.getByRole('button', { name: '切换侧栏' })
  await toggle.focus()
  await expect(page.getByRole('tooltip')).toHaveText('切换侧栏')
  await toggle.press('Enter')
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await toggle.press('Enter')
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')

  const all = page.getByRole('tab', { name: /全部工具/ })
  await all.focus()
  await all.press('ArrowRight')
  const recent = page.getByRole('tab', { name: /最近使用/ })
  await expect(recent).toBeFocused()
  await expect(recent).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('tabpanel')).toContainText('还没有最近使用的工具')
})
