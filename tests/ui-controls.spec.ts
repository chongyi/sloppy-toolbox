import { expect, test } from '@playwright/test'
import type { ToolViewport } from '@sloppy/tools-dev-sdk'
import { registerTestRemote } from './fixtures/test-remote'

registerTestRemote(
  'controls-lab',
  { 'zh-CN': '控件', en: 'Controls' },
  'packages/ui-sdk/tests/controls-fixture.tsx',
)

test('uncontrolled selection preserves zero, string zero, empty string, and clear', async ({
  page,
}) => {
  await page.goto('/tools/controls-lab')
  const select = page.getByRole('combobox', { name: 'Format' })
  await expect(select).toHaveText('Number zero')
  for (const [label, encoded] of [
    ['String zero', '"0"'],
    ['Empty string', '""'],
    ['Number zero', '0'],
  ]) {
    await select.click()
    await page.getByRole('option', { name: label }).click()
    await expect(select).toHaveText(label)
    await expect(page.locator('output')).toHaveText(encoded)
  }
  await page.getByRole('button', { name: '清除选择' }).click()
  await expect(page.locator('output')).toHaveText('unset')
  await expect(select).toBeFocused()
  await select.press('Space')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(select).toHaveAttribute('aria-expanded', 'false')
})

test('range slider thumbs, switch and clamped textarea react to keyboard input', async ({
  page,
}) => {
  await page.goto('/tools/controls-lab')
  const low = page.getByRole('slider', { name: 'Low' })
  const high = page.getByRole('slider', { name: 'High' })
  await low.press('ArrowRight')
  await expect(low).toHaveAttribute('aria-valuenow', '3')
  await expect(high).toHaveAttribute('aria-valuenow', '8')
  await high.press('ArrowLeft')
  await expect(high).toHaveAttribute('aria-valuenow', '7')
  const toggle = page.getByRole('switch', { name: 'Option' })
  await expect(toggle).toBeChecked()
  await toggle.press('Space')
  await expect(toggle).not.toBeChecked()
  const notes = page.getByRole('textbox', { name: 'Notes' })
  const height = () => notes.evaluate(element => element.getBoundingClientRect().height)
  const minimum = await height()
  await notes.fill('a\nb\nc')
  const maximum = await height()
  expect(maximum).toBeGreaterThan(minimum)
  await notes.fill('a\nb\nc\nd\ne')
  expect(await height()).toBe(maximum)
  await notes.fill('')
  expect(await height()).toBe(minimum)
})

test('a remote Select and Popover dismiss within the host dialog and restore focus', async ({
  page,
}) => {
  await page.goto('/tools/controls-lab')
  const opener = page.getByRole('button', { name: 'Open modal' })
  await opener.click()
  const dialog = page.getByRole('dialog', { name: 'Modal controls' })
  const select = dialog.getByRole('combobox', { name: 'Nested format' })
  await select.click()
  await page.getByRole('option', { name: 'Code' }).click()
  await expect(select).toHaveText('Code')
  await select.press('Space')
  await expect(dialog.getByRole('listbox')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(select).toHaveAttribute('aria-expanded', 'false')
  await expect(select).toBeFocused()
  const more = dialog.getByRole('button', { name: 'More options' })
  await more.click()
  await dialog.getByRole('button', { name: 'Popup action' }).click()
  await page.keyboard.press('Escape')
  await expect(more).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(opener).toBeFocused()
})

test('composed primitives can veto Escape and then dismiss one layer at a time', async ({
  page,
}) => {
  await page.goto('/tools/controls-lab')
  const opener = page.getByRole('button', { name: 'Open modal' })
  await opener.click()
  const modal = page.getByRole('dialog', { name: 'Modal controls' })
  const select = modal.getByRole('combobox', { name: 'Raw format' })
  const list = page.getByRole('listbox')
  await select.click()
  await expect(list).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(list).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(list).toBeHidden()
  await expect(select).toBeFocused()
  const trigger = modal.getByRole('button', { name: 'Raw options' })
  await trigger.click()
  const action = page.getByRole('button', { name: 'Raw action' })
  await action.click()
  await page.keyboard.press('Escape')
  await expect(action).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(action).toBeHidden()
  await expect(trigger).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(opener).toBeFocused()
})

test('a remote can adapt its layout and declare window actions across navigation modes', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/tools/controls-lab/window')
  const header = page.getByRole('navigation', { name: '面包屑' })
  const nav = page.getByRole('navigation', { name: '工具导航' })
  const draft = page.getByRole('textbox', { name: 'Draft' })
  const save = page.getByRole('button', { name: 'Save draft' })
  const saved = page.getByLabel('Saved draft')
  const viewport = async (): Promise<ToolViewport> => JSON.parse(await page.getByTestId('viewport').innerText())
  const columns = () => page.getByTestId('responsive-grid').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length)
  await expect(header).toContainText('窗体编辑器')
  await expect(save).toBeDisabled()
  await expect.poll(columns).toBe(2)
  const withSidebar = (await viewport()).contentRect
  await page.getByRole('button', { name: '切换侧栏' }).click()
  await expect.poll(async () => (await viewport()).contentRect.width).toBeGreaterThan(withSidebar.width)
  await draft.fill('first draft')
  await save.click()
  await expect(saved).toHaveText('first draft')

  for (const [width, height] of [[390, 844], [844, 390], [1024, 500]]) {
    await page.setViewportSize({ width, height })
    await expect.poll(async () => {
      const snap = await viewport()
      return [snap.width, snap.height, snap.navigationMode]
    }).toEqual([width, height, 'tabbar'])
    await expect(nav.getByRole('link')).toHaveCount(1)
    await expect(draft).toHaveValue('first draft')
    const bounds = (await viewport()).contentRect
    expect(bounds.top).toBeGreaterThan(0)
    expect(bounds.bottom).toBeLessThanOrEqual((await nav.boundingBox())!.y + 1)
    if (width === 390) await expect.poll(columns).toBe(1)
  }
  await draft.fill('edited draft')
  await page.getByRole('button', { name: '页面操作' }).click()
  await page.getByRole('menuitem', { name: 'Save draft' }).click()
  await expect(saved).toHaveText('edited draft')
  await page.setViewportSize({ width: 1024, height: 501 })
  await expect.poll(async () => (await viewport()).navigationMode).toBe('sidebar')
  await expect(draft).toHaveValue('edited draft')
  await page.getByRole('link', { name: 'Close editor' }).click()
  await expect(header).toContainText('控件')
  await expect(header).not.toContainText('窗体编辑器')
  await expect(save).toHaveCount(0)
})

test.describe('touch viewport', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  test('the remote observes the visible content bounds separately from layout size', async ({ page }) => {
    await page.goto('/tools/controls-lab/window')
    const viewport = async (): Promise<ToolViewport> => JSON.parse(await page.getByTestId('viewport').innerText())
    await expect.poll(async () => (await viewport()).touch).toBe(true)
    expect((await viewport()).hover).toBe(false)
    const initial = await viewport()
    const session = await page.context().newCDPSession(page)
    await session.send('Emulation.setPageScaleFactor', { pageScaleFactor: 2 })
    await expect.poll(async () => (await viewport()).contentRect.height).toBeLessThan(initial.contentRect.height)
    expect((await viewport()).width).toBe(initial.width)
    expect((await viewport()).navigationMode).toBe('tabbar')
  })
})

test('the fifth favorite can be dragged into the mobile tab bar', async ({ page }) => {
  await page.setViewportSize({ width: 440, height: 900 })
  await page.addInitScript(() => localStorage.setItem('sloppy-toolbox.preferences.v1', JSON.stringify({
    locale: 'zh-CN', favorites: ['home', 'missing', 'hash', 'base64', 'text-length', 'date-time', 'controls-lab'],
  })))
  await page.goto('/')
  const nav = page.getByRole('navigation', { name: '工具导航' })
  const links = nav.getByRole('link')
  await expect(links).toHaveText(['主页', '哈希工具', 'Base64 编解码', '文本长度计算', '日期与时间'])
  await expect(nav.getByRole('group', { name: '已标星' }).getByRole('link')).toHaveCount(4)
  const tabsFitOneRow = await links.evaluateAll(elements => {
    const boxes = elements.map(el => el.getBoundingClientRect())
    return boxes.every(box => box.top === boxes[0].top && box.width >= 44 && box.right <= innerWidth)
  })
  expect(tabsFitOneRow).toBe(true)
  await page.getByRole('tab', { name: /已标星/ }).click()
  const handle = page.getByRole('button', { name: '调整控件的顺序' })
  await handle.evaluate(el => el.scrollIntoView({ block: 'end' }))
  const target = page.getByRole('article').filter({ has: page.getByRole('heading', { name: '日期与时间' }) })
  await handle.dragTo(target)
  await expect(links).toHaveText(['主页', '哈希工具', 'Base64 编解码', '文本长度计算', '控件'])
  await page.setViewportSize({ width: 1280, height: 820 })
  await expect(nav.getByRole('region', { name: '已标星' }).getByRole('link'))
    .toHaveText(['哈希工具', 'Base64 编解码', '文本长度计算', '控件', '日期与时间'])
})
