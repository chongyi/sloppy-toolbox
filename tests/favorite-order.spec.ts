import { expect, test, type Locator, type Page } from '@playwright/test'

const prefs = 'sloppy-toolbox.preferences.v1'

async function starred(page: Page, favorites: string[]) {
  await page.addInitScript(({ prefs, favorites }) => {
    if (!localStorage.getItem(prefs)) {
      localStorage.setItem(prefs, JSON.stringify({ locale: 'zh-CN', favorites, recent: [] }))
    }
  }, { prefs, favorites })
  await page.goto('/')
  await page.getByRole('tab', { name: /已标星/ }).click()
}

function saved(page: Page) {
  return page.evaluate(key => JSON.parse(localStorage.getItem(key)!).favorites as string[], prefs)
}

async function center(locator: Locator) {
  const box = (await locator.boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

test('filtered keyboard and menu moves persist, including stars outside the current results', async ({ page }) => {
  const original = ['base64', 'hash', 'text-length', 'not-in-registry', 'home', 'date-time']
  await starred(page, original)
  const home = page.getByRole('article').first()
  await expect(home.getByRole('link')).toHaveText('主页')
  await expect(home.getByRole('button', { name: /调整/ })).toHaveCount(0)

  await page.getByRole('textbox', { name: /搜索工具/ }).fill('utf-8')
  const cards = page.getByRole('article')
  await expect(cards).toHaveCount(2)
  const base64 = page.getByRole('button', { name: '调整Base64 编解码的顺序' })
  await base64.press('ArrowDown')
  const moved = ['hash', 'text-length', 'base64', 'not-in-registry', 'home', 'date-time']
  await expect.poll(() => saved(page)).toEqual(moved)
  await expect(cards.getByRole('heading')).toHaveText(['文本长度计算', 'Base64 编解码'])
  await expect(base64).toBeFocused()

  await page.reload()
  await page.getByRole('tab', { name: /已标星/ }).click()
  await expect(cards.getByRole('heading')).toHaveText([
    '主页', '哈希工具', '文本长度计算', 'Base64 编解码', '日期与时间',
  ])
  await base64.press('Enter')
  await expect(page.getByRole('menu', { name: '调整Base64 编解码的顺序' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(0)
  await expect(base64).toBeFocused()
  await base64.press('Enter')
  await page.getByRole('menuitem', { name: '向前移动' }).click()
  await expect.poll(() => saved(page)).toEqual(['hash', 'base64', 'text-length', 'not-in-registry', 'home', 'date-time'])
})

test('mouse dragging previews the target and only commits a release over a favorite', async ({ page }) => {
  await starred(page, ['base64', 'hash'])
  const source = page.getByRole('button', { name: '调整Base64 编解码的顺序' })
  const target = page.getByRole('article').filter({ has: page.getByRole('heading', { name: '哈希工具' }) })
  await source.scrollIntoViewIfNeeded()
  const start = await center(source)
  const end = await center(target)
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(end.x, end.y, { steps: 4 })
  await expect(target).toHaveAttribute('data-sort-target', 'true')
  await expect.poll(() => saved(page)).toEqual(['base64', 'hash'])
  await page.mouse.move(1, 1)
  await page.mouse.up()
  await expect(target).not.toHaveAttribute('data-sort-target')
  expect(await saved(page)).toEqual(['base64', 'hash'])
  // The same mouse can start on the nested SVG, then have the card's native link
  // scroll under its original coordinates before the first move. The handle must
  // keep this sequence even if the browser tries to start dragging that link.
  const grip = await center(source.locator('svg'))
  await page.mouse.move(grip.x, grip.y)
  await page.mouse.down()
  await page.locator('#main-content').evaluate(box => { box.scrollTop += 32 })
  expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('a')?.pathname, grip))
    .toBe('/tools/base64')
  const destination = await center(target)
  await page.mouse.move(destination.x, destination.y)
  await expect(target).toHaveAttribute('data-sort-target', 'true')
  await expect.poll(() => saved(page)).toEqual(['base64', 'hash'])
  await page.mouse.up()
  await expect.poll(() => saved(page)).toEqual(['hash', 'base64'])
  await expect(page.getByRole('menu')).toHaveCount(0)
})

test.describe('touch reordering', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

  test('cancellation discards the preview and release commits the drag', async ({ page, context }) => {
    await starred(page, ['base64', 'hash'])
    const input = await context.newCDPSession(page)
    const handle = page.getByRole('button', { name: '调整Base64 编解码的顺序' })
    const target = page.locator('[data-sort-id="hash"]')
    await handle.evaluate(button => button.scrollIntoView({ block: 'center' }))
    const start = await center(handle.locator('svg'))
    const end = await center(target)
    for (const finish of ['touchCancel', 'touchEnd'] as const) {
      await input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] })
      await input.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [end] })
      await expect(target).toHaveAttribute('data-sort-target', 'true')
      await input.send('Input.dispatchTouchEvent', { type: finish, touchPoints: [] })
      await expect(target).not.toHaveAttribute('data-sort-target')
      expect(await saved(page)).toEqual(finish === 'touchEnd' ? ['hash', 'base64'] : ['base64', 'hash'])
    }
    await expect(page.getByRole('menu')).toHaveCount(0)
    await expect(page).toHaveURL(/\/$/)
  })
})
