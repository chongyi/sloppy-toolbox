import { expect, test, type Locator, type Page } from '@playwright/test'

test.use({ timezoneId: 'UTC' })

const shanghai = 'Asia/Shanghai'
const tokyo = 'Asia/Tokyo'
const filters = (page: Page) => page.getByRole('button', { name: '筛选条件', exact: true })
const manager = (page: Page) => page.getByRole('dialog', { name: '管理筛选项' })
const table = (page: Page) => page.getByRole('table', { name: '世界时区表' })
const row = (page: Page, zone: string) => table(page).locator(`tr[data-zone="${zone}"]`)

async function openManager(page: Page) {
  await filters(page).click()
  await page.getByRole('button', { name: '管理筛选项', exact: true }).click()
  await expect(manager(page)).toBeVisible()
}

async function createGroup(page: Page, name: string) {
  await manager(page).getByRole('textbox', { name: '分组名称' }).fill(name)
  await manager(page).getByRole('button', { name: '创建分组' }).click()
  await expect(manager(page).getByRole('combobox', { name: '查看分组' })).toHaveText(name)
}

async function viewGroup(page: Page, name: string) {
  await manager(page).getByRole('combobox', { name: '查看分组' }).click()
  await page.getByRole('option', { name, exact: true }).click()
}

async function addFromContextMenu(page: Page, target: Locator, name: string) {
  await target.click({ button: 'right' })
  await page.getByRole('menuitem', { name: '分组', exact: true }).click()
  await page.getByRole('menuitem', { name: `加入「${name}」`, exact: true }).click()
}

test('map and table share followed zones and group members across reloads', async ({ page }) => {
  await page.goto('/tools/date-time')
  await openManager(page)
  await expect(manager(page).getByRole('combobox', { name: '查看分组' })).toHaveText('关注')
  await expect(manager(page).getByRole('button', { name: '删除分组' })).toHaveCount(0)
  await createGroup(page, '协作')
  await page.keyboard.press('Escape')

  const city = page.getByRole('button', { name: /上海 ·/ })
  await city.press('Shift+F10')
  await page.getByRole('menuitem', { name: '关注时区', exact: true }).click()
  const favorite = row(page, shanghai).getByRole('button', { name: `关注 ${shanghai}`, exact: true })
  await expect(favorite).toHaveAttribute('aria-pressed', 'true')
  await addFromContextMenu(page, city, '协作')
  await addFromContextMenu(page, row(page, tokyo), '协作')
  await row(page, tokyo).getByRole('button', { name: `关注 ${tokyo}` }).click()
  await page.reload()
  await expect(favorite).toHaveAttribute('aria-pressed', 'true')

  await openManager(page)
  await manager(page).getByRole('button', { name: `取消关注 ${tokyo}` }).click()
  await viewGroup(page, '协作')
  await manager(page).getByRole('button', { name: `移除 ${shanghai}` }).click()
  await expect(manager(page).getByRole('list', { name: '时区成员' })).toContainText(tokyo)
  await expect(manager(page).getByRole('list', { name: '时区成员' })).not.toContainText(shanghai)
  await page.keyboard.press('Escape')
  await expect(row(page, tokyo).getByRole('button', { name: `关注 ${tokyo}` })).toHaveAttribute('aria-pressed', 'false')
  await addFromContextMenu(page, row(page, shanghai), '协作')
  await city.click({ button: 'right' })
  await page.getByRole('menuitem', { name: '分组', exact: true }).click()
  await page.getByRole('menuitem', { name: '移出「协作」', exact: true }).click()
  await expect(favorite).toHaveAttribute('aria-pressed', 'true')
})

test('group filters set the zone picker to their live intersection, including an empty result', async ({ page }) => {
  await page.goto('/tools/date-time')
  await openManager(page)
  await createGroup(page, '会议')
  await createGroup(page, '亚洲')
  await page.keyboard.press('Escape')
  await addFromContextMenu(page, row(page, shanghai), '会议')
  await addFromContextMenu(page, row(page, tokyo), '亚洲')
  await row(page, shanghai).getByRole('button', { name: `关注 ${shanghai}` }).click()
  await row(page, tokyo).getByRole('button', { name: `关注 ${tokyo}` }).click()

  const choices = page.locator('.dt-table-filters .stui-combo-chip')
  await filters(page).click()
  const picker = page.getByRole('dialog', { name: '筛选条件' })
  await picker.getByRole('option', { name: '关注', exact: true }).click()
  await expect(choices).toHaveCount(2)
  await picker.getByRole('group', { name: '分组' }).getByRole('option', { name: '会议' }).click()
  await expect(choices).toHaveCount(1)
  await expect(choices).toContainText(shanghai)
  await expect(table(page).locator('tbody tr')).toHaveCount(1)
  await picker.getByRole('option', { name: '亚洲', exact: true }).click()
  await expect(choices).toHaveCount(0)
  await expect(table(page).locator('tbody tr')).toHaveCount(0)
  await expect(page.getByText('没有同时满足所选条件的时区。')).toBeVisible()
  await picker.getByRole('button', { name: '管理筛选项' }).click()
  await viewGroup(page, '亚洲')
  await manager(page).getByRole('button', { name: '删除分组' }).click()
  await page.getByRole('dialog', { name: '删除「亚洲」？' }).getByRole('button', { name: '删除分组' }).click()
  await page.keyboard.press('Escape')
  await expect(choices).toHaveCount(1)
  await expect(choices).toContainText(shanghai)
  await expect(row(page, shanghai)).toBeVisible()

  // Manually editing the computed zone list switches back to direct selection.
  await page.getByRole('combobox', { name: '筛选时区', exact: true }).fill(tokyo)
  await page.getByRole('listbox').getByRole('option').filter({ hasText: tokyo }).click()
  await page.keyboard.press('Escape')
  await expect(choices).toHaveCount(2)
  await filters(page).click()
  await expect(picker.getByRole('option', { name: '关注', exact: true })).toHaveAttribute('aria-selected', 'false')
  await expect(picker.getByRole('option', { name: '会议', exact: true })).toHaveAttribute('aria-selected', 'false')
})

test('on a phone unfollowing the last match updates the chips and keeps the filter active', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 750 })
  await page.goto('/tools/date-time')
  const zone = 'America/Argentina/Buenos_Aires'
  const star = row(page, zone).getByRole('button', { name: `关注 ${zone}` })
  await star.click()
  await filters(page).click()
  const search = page.getByRole('combobox', { name: '搜索筛选条件' })
  await search.fill('关注')
  await search.press('Enter')
  await expect(page.getByRole('option', { name: '关注', exact: true })).toHaveAttribute('aria-selected', 'true')
  await page.keyboard.press('Escape')
  const chip = page.locator('.dt-table-filters .stui-combo-chip')
  await expect(chip).toContainText(zone)
  const chipBox = (await chip.boundingBox())!
  const filtersBox = (await filters(page).boundingBox())!
  expect(chipBox.x + chipBox.width).toBeLessThanOrEqual(filtersBox.x)
  await star.click()
  await expect(chip).toHaveCount(0)
  await expect(table(page).locator('tbody tr')).toHaveCount(0)
  await filters(page).click()
  const following = page.getByRole('option', { name: '关注', exact: true })
  await expect(following).toHaveAttribute('aria-selected', 'true')
  await following.click()
  await expect.poll(() => table(page).locator('tbody tr').count()).toBeGreaterThan(400)
})
