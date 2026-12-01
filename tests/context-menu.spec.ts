import { expect, test } from '@playwright/test'
import { registerTestRemote } from './fixtures/test-remote'

registerTestRemote('context-menu-test', { 'zh-CN': '菜单测试', en: 'Menu test' },
  'tests/fixtures/context-menu-plugin.tsx')

test.beforeEach(async ({ page }) => { await page.goto('/tools/context-menu-test') })

test('an element anchor supports keyboard selection through a submenu', async ({ page }) => {
  const trigger = page.getByRole('button', { name: 'Actions', exact: true })
  const triggerBox = (await trigger.boundingBox())!
  await trigger.press('Enter')
  const menu = page.getByRole('menu', { name: '项目操作' })
  const first = menu.getByRole('menuitem', { name: 'Open', exact: true })
  await expect(first).toBeFocused()
  await first.locator('svg').evaluate(icon => (icon as SVGSVGElement).focus())
  await expect(first).toBeFocused()
  const menuBox = (await menu.boundingBox())!
  // The trigger is near the top with ample room below it.
  expect(Math.abs(menuBox.y - (triggerBox.y + triggerBox.height))).toBeLessThan(12)
  expect(Math.abs(menuBox.x - triggerBox.x)).toBeLessThan(12)
  await expect(menu.getByRole('menuitem', { name: 'Unavailable' })).toBeDisabled()
  await expect(menu.getByRole('separator')).toHaveCount(1)
  await page.keyboard.press('ArrowDown')
  await expect(menu.getByRole('menuitem', { name: 'More' })).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('menuitem', { name: 'Archive' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByLabel('Menu result')).toHaveText('archive')
  await expect(page.getByRole('menu')).toHaveCount(0)
})

test('a point anchor follows the pointer and fits near the viewport edge', async ({ page }) => {
  const target = page.getByRole('button', { name: 'Right-click here' })
  await expect(target).toBeVisible()
  const viewport = page.viewportSize()!
  for (const point of [
    { x: viewport.width - 242, y: viewport.height - 145 },
    { x: viewport.width - 2, y: viewport.height - 2 },
  ]) {
    await page.mouse.click(point.x, point.y, { button: 'right' })
    const menu = page.getByRole('menu', { name: '项目操作' })
    await expect(menu).toBeVisible()
    await expect.poll(async () => {
      const box = await menu.boundingBox()
      if (!box) return false
      const right = box.x + box.width
      const bottom = box.y + box.height
      const distance = Math.max(0, box.x - point.x, point.x - right, box.y - point.y, point.y - bottom)
      return distance < 12 && box.x >= 0 && box.y >= 0 && right <= viewport.width && bottom <= viewport.height
    }).toBe(true)
    await page.keyboard.press('Escape')
    await expect(menu).toHaveCount(0)
    await expect(target).toBeFocused()
  }
})

test('Escape dismisses the submenu, menu and owning dialog in order', async ({ page }) => {
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Editor' })
  const trigger = dialog.getByRole('button', { name: 'Actions', exact: true })
  await trigger.click()
  const menu = dialog.getByRole('menu', { name: '项目操作' })
  await expect(menu.getByRole('menuitem', { name: 'Open' })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowRight')
  const nested = dialog.getByRole('menuitem', { name: 'Archive' })
  await expect(nested).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(nested).toHaveCount(0)
  await expect(menu.getByRole('menuitem', { name: 'More' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(menu).toHaveCount(0)
  await expect(trigger).toBeFocused()
  await expect(dialog.getByLabel('Menu result')).toHaveText('Cancelled')
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
})

test('the first outside pointer press cancels a newly opened menu', async ({ page }) => {
  await page.getByRole('button', { name: 'Actions', exact: true }).click()
  const menu = page.getByRole('menu', { name: '项目操作' })
  await expect(menu).toBeVisible()
  await page.mouse.click(8, 8)
  await expect(menu).toHaveCount(0)
  await expect(page.getByLabel('Menu result')).toHaveText('Cancelled')
})
