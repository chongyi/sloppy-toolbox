import { expect, test, type Locator, type Page } from '@playwright/test'

const route = '/tools/date-time/calendar'
const clockDate = new Date('2025-07-25T10:00:00+08:00')
test.use({ timezoneId: 'Asia/Shanghai', viewport: { width: 1360, height: 980 } })

async function openCalendar(page: Page) {
  await page.clock.setFixedTime(clockDate)
  await page.goto(route)
  await expect(page.getByRole('grid')).toBeVisible()
}

async function search(page: Page, text: string) {
  const query = page.getByRole('textbox', { name: '检索日期' })
  await query.fill(text)
  await query.press('Enter')
}

function selected(page: Page) {
  return page.getByRole('region', { name: '当日概览' }).locator('time')
}

function cell(page: Page, date: string) {
  return page.locator(`[role="gridcell"][data-date="${date}"]`)
}

async function center(locator: Locator) {
  await locator.scrollIntoViewIfNeeded()
  const box = await locator.boundingBox()
  if (!box) throw new Error('Calendar date is outside the viewport')
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

test('search and both pickers select the same civil date, including a leap lunar month', async ({ page }) => {
  const modules: string[] = []
  page.on('request', request => modules.push(request.url()))
  await page.clock.setFixedTime(clockDate)
  await page.goto('/tools/date-time/timestamp')
  await expect(page.getByRole('button', { name: '暂停' })).toBeVisible()
  expect(modules.some(url => /\/(CalendarPage|tyme4ts)-[^/]+\.js/.test(url))).toBe(false)
  await page.getByRole('link', { name: '万年历', exact: true }).click()
  await expect(page).toHaveURL(new RegExp(route + '$'))
  const card = page.getByRole('region', { name: '当日概览' })
  await expect(selected(page)).toHaveAttribute('datetime', '2025-07-25')
  expect(modules.some(url => /\/CalendarPage-[^/]+\.js/.test(url))).toBe(true)
  const gridBounds = (await page.getByRole('grid').boundingBox())!
  expect((await card.boundingBox())!.x).toBeGreaterThanOrEqual(gridBounds.x + gridBounds.width)
  await expect(card).toContainText('闰六月初一')
  await search(page, '8/15')
  await expect(selected(page)).toHaveAttribute('datetime', '2025-08-15')
  await search(page, '八月十五')
  await expect(selected(page)).toHaveAttribute('datetime', '2025-10-06')
  await search(page, '农历2024年闰六月初一')
  await expect(page.getByRole('alert')).toContainText('没有指定的闰月')
  await expect(selected(page)).toHaveAttribute('datetime', '2025-10-06')

  await page.getByRole('button', { name: '公历选日' }).click()
  let picker = page.getByRole('dialog', { name: '公历选日' })
  await picker.getByRole('combobox', { name: '年', exact: true }).selectOption('2024')
  await picker.getByRole('combobox', { name: '月', exact: true }).selectOption('2')
  await picker.getByRole('combobox', { name: '日', exact: true }).selectOption('29')
  await picker.getByRole('button', { name: '跳转' }).click()
  await expect(selected(page)).toHaveAttribute('datetime', '2024-02-29')
  await page.getByRole('button', { name: '农历选日' }).click()
  picker = page.getByRole('dialog', { name: '农历选日' })
  await picker.getByRole('combobox', { name: '年', exact: true }).selectOption('2025')
  await picker.getByRole('combobox', { name: '月', exact: true }).selectOption('-6')
  await picker.getByRole('combobox', { name: '日', exact: true }).selectOption('1')
  await picker.getByRole('button', { name: '跳转' }).click()
  await expect(selected(page)).toHaveAttribute('datetime', '2025-07-25')
})

test('a date context menu jumps by calendar months and Back to today restores the view', async ({ page }) => {
  await openCalendar(page)
  await search(page, '2024-01-01')
  await cell(page, '2024-01-31').click({ button: 'right' })
  await page.getByRole('menuitem', { name: '相对跳转' }).click()
  const dialog = page.getByRole('dialog', { name: '相对跳转' })
  await expect(dialog).toContainText('2024-01-31')
  await expect.poll(() => dialog.evaluate(el => el.contains(document.activeElement))).toBe(true)
  await dialog.getByLabel('单位').selectOption('months')
  await dialog.getByRole('button', { name: '跳转' }).click()
  await expect(selected(page)).toHaveAttribute('datetime', '2024-02-29')
  await expect(page.getByRole('grid')).toBeFocused()
  await page.getByRole('button', { name: '上个月' }).click()
  await expect(selected(page)).toHaveAttribute('datetime', '2024-01-29')
  await page.getByRole('button', { name: '下个月' }).click()
  await expect(selected(page)).toHaveAttribute('datetime', '2024-02-29')
  await page.getByRole('button', { name: '回到今日' }).click()
  await expect(cell(page, '2025-07-25')).toHaveAttribute('aria-current', 'date')
  await expect(selected(page)).toHaveAttribute('datetime', '2025-07-25')
  await expect(page.getByRole('heading', { name: '2025年7月' })).toBeVisible()
})

test('keyboard dismissal restores the originating day from a recycled cell or the range toolbar', async ({ page }) => {
  await openCalendar(page)
  const grid = page.getByRole('grid')
  const origin = cell(page, '2025-07-25')
  const firstDayAction = page.getByRole('menuitem', { name: '相对跳转' })
  const id = (await origin.getAttribute('id'))!
  await grid.press('Shift+F10')
  await expect(page.getByRole('menu', { name: '日期操作' })).toBeVisible()
  await expect(firstDayAction).toBeFocused()
  await page.locator('[data-calendar-scroll]').evaluate(el => { el.scrollTop += el.clientHeight * 4 })
  await expect(origin).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(grid).toBeFocused()
  await expect(origin).toBeInViewport()
  await expect(grid).toHaveAttribute('aria-activedescendant', id)

  await grid.press('ContextMenu')
  await expect(firstDayAction).toBeFocused()
  await page.keyboard.press('End')
  await expect(page.getByRole('menuitem', { name: '选择模式' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(grid).toBeFocused()
  const actions = page.getByRole('button', { name: '选区操作' })
  await actions.click()
  await expect(page.getByRole('menu', { name: '选区操作' })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: '计算区间长度' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(grid).toBeFocused()
  await expect(grid).toHaveAttribute('aria-activedescendant', id)
  await expect(page.locator('[data-range=true]')).toHaveCount(1)
})

test('navigating back dismisses the calendar menu within the date-time tool', async ({ page }) => {
  await page.goto('/tools/date-time/timestamp')
  await page.getByRole('link', { name: '万年历', exact: true }).click()
  await page.getByRole('grid').press('Shift+F10')
  await expect(page.getByRole('menu', { name: '日期操作' })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: '相对跳转' })).toBeFocused()
  await page.goBack()
  await expect(page).toHaveURL(/\/date-time\/timestamp$/)
  await expect(page.getByRole('menu')).toHaveCount(0)
  await page.getByRole('button', { name: '暂停' }).click()
  await expect(page.getByRole('button', { name: '继续' })).toBeVisible()
})

test('year, month and day buttons navigate through leap day and clamp month ends', async ({ page }) => {
  await openCalendar(page)
  await search(page, '2024-01-31')
  const steps = [
    ['下个月', '2024-02-29'],
    ['下一天', '2024-03-01'],
    ['上一天', '2024-02-29'],
    ['下一年', '2025-02-28'],
    ['上一年', '2024-02-28'],
    ['上个月', '2024-01-28'],
  ] as const
  for (const [name, date] of steps) {
    await page.getByRole('button', { name, exact: true }).click()
    await expect(selected(page)).toHaveAttribute('datetime', date)
    await expect(cell(page, date)).toHaveAttribute('aria-selected', 'true')
  }
})

test('the first and last supported months retain their headers and navigation limits', async ({ page }) => {
  await openCalendar(page)
  await search(page, '1901-01-01')
  await expect(page.getByRole('heading', { name: '1901年1月' })).toBeVisible()
  await expect(page.getByRole('button', { name: '上个月' })).toBeDisabled()
  await expect(page.getByRole('button', { name: '上一年' })).toBeDisabled()
  await expect(page.getByRole('button', { name: '上一天' })).toBeDisabled()
  await page.getByRole('button', { name: '下一天' }).click()
  await expect(selected(page)).toHaveAttribute('datetime', '1901-01-02')
  await expect(page.getByRole('button', { name: '上一天' })).toBeEnabled()
  await search(page, '2100-12-31')
  await expect(page.getByRole('heading', { name: '2100年12月' })).toBeVisible()
  await expect(page.getByRole('button', { name: '下个月' })).toBeDisabled()
  await expect(page.getByRole('button', { name: '下一年' })).toBeDisabled()
  await expect(page.getByRole('button', { name: '下一天' })).toBeDisabled()
  await page.getByRole('button', { name: '上一天' }).click()
  await expect(selected(page)).toHaveAttribute('datetime', '2100-12-30')
  await page.getByRole('button', { name: '下一天' }).click()
  await expect(selected(page)).toHaveAttribute('datetime', '2100-12-31')
  await search(page, '2101-01-01')
  await expect(page.getByRole('alert')).toContainText('2100-12-31')
  await expect(selected(page)).toHaveAttribute('datetime', '2100-12-31')
})

test('all six English date navigation buttons fit on a narrow phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 })
  await openCalendar(page)
  await page.getByRole('button', { name: /切换语言/ }).click()
  await page.getByRole('menuitemradio', { name: 'English' }).click()
  for (const unit of ['year', 'month', 'day']) {
    const region = page.getByRole('region', { name: unit === 'day' ? 'Day overview' : 'Calendar', exact: true })
    for (const direction of ['Previous', 'Next']) {
      const button = region.getByRole('button', { name: direction + ' ' + unit, exact: true })
      await expect(button).toBeEnabled()
      await button.scrollIntoViewIfNeeded()
      await expect(button).toBeInViewport({ ratio: 1 })
    }
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  expect(await page.locator('#main-content').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  await page.getByRole('button', { name: 'Next day' }).click()
  await expect(page.getByRole('region', { name: 'Day overview' }).locator('time'))
    .toHaveAttribute('datetime', '2025-07-26')
})

test('search, cells and the lunar picker use the same Observatory month boundary in 2057', async ({ page }) => {
  await openCalendar(page)
  await search(page, '农历2057年九月初一')
  await expect(selected(page)).toHaveAttribute('datetime', '2057-09-28')
  await expect(cell(page, '2057-09-28')).toHaveText('28九月')
  await page.getByRole('button', { name: '农历选日' }).click()
  const picker = page.getByRole('dialog', { name: '农历选日' })
  const day = picker.getByRole('combobox', { name: '日', exact: true })
  await day.selectOption('30')
  await picker.getByRole('button', { name: '跳转' }).click()
  await expect(selected(page)).toHaveAttribute('datetime', '2057-10-27')
  await expect(page.getByRole('region', { name: '当日概览' })).toContainText('九月三十')
})

test('right-click selection supports both calculations and keeps the range highlighted', async ({ page }) => {
  await openCalendar(page)
  const start = cell(page, '2025-07-21')
  await start.click({ button: 'right' })
  await page.getByRole('menuitem', { name: '选择模式' }).click()
  const dest = await center(cell(page, '2025-07-27'))
  const from = await center(start)
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(dest.x, dest.y, { steps: 4 })
  await page.mouse.up()
  await page.getByRole('menuitem', { name: '计算区间长度' }).click()
  const report = page.getByRole('region', { name: '区间长度' })
  await expect(report).toBeFocused()
  await expect(report).toContainText('+7 天')
  await expect(report).toContainText('+6 天')
  await expect(report).toContainText('+1 周')
  await expect(page.locator('[data-range=true]')).toHaveCount(7)
  await page.getByRole('button', { name: '选区操作' }).click()
  await page.getByRole('menuitem', { name: '计算周末天数' }).click()
  const weekends = page.getByRole('region', { name: '周末统计' })
  await expect(weekends).toBeFocused()
  await expect(weekends).toContainText('2 天')
  await expect(weekends).toContainText('1 个周末')
  await page.getByRole('button', { name: '选区操作' }).click()
  await page.getByRole('menuitem', { name: '计算周末天数' }).click()
  await expect(weekends).toBeFocused()
  await page.getByRole('button', { name: '选区操作' }).click()
  await page.getByRole('menuitem', { name: '退出选择模式' }).click()
  await expect(page.locator('[data-range=true]')).toHaveCount(0)
})

test('holding the pointer at the edge extends across months with a bounded number of rows', async ({ page }) => {
  await openCalendar(page)
  await search(page, '2025-07-01')
  const grid = page.getByRole('grid')
  const scroll = page.locator('[data-calendar-scroll]')
  const start = cell(page, '2025-07-15')
  await start.click({ button: 'right' })
  await page.getByRole('menuitem', { name: '选择模式' }).click()
  const from = await center(start)
  const bounds = (await scroll.boundingBox())!
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x, bounds.y + bounds.height - 2, { steps: 4 })
  await expect.poll(() => grid.locator('[data-endpoint=true]').last().getAttribute('data-date'))
    .toMatch(/^2025-0[89]/)
  const rows = grid.getByRole('row')
  expect(await rows.count()).toBeLessThan(20)
  const top = () => scroll.evaluate(el => el.scrollTop)
  const before = await top()
  await expect.poll(top).toBeGreaterThan(before + 200)
  await page.mouse.up()
  await expect(page.getByRole('menu', { name: '选区操作' })).toHaveCount(1)
  const stopped = await top()
  await page.evaluate(() => new Promise<void>(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
  }))
  expect(await top()).toBe(stopped)
  expect(await rows.count()).toBeLessThan(20)
  await page.getByRole('menuitem', { name: '计算区间长度' }).click()
  await expect(page.getByRole('region', { name: '区间长度' })).toContainText('2025-07-15')
})

test('keyboard range selection crosses a month and Escape restores single-day mode', async ({ page }) => {
  await openCalendar(page)
  await search(page, '2025/8/1')
  const grid = page.getByRole('grid')
  await grid.focus()
  await grid.press('Shift+ArrowLeft')
  await grid.press('Shift+ArrowLeft')
  await grid.press('Enter')
  await expect(page.getByRole('menu')).toBeVisible()
  await expect(page.getByRole('menuitem', { name: '计算区间长度' })).toBeFocused()
  await page.getByRole('menuitem', { name: '计算区间长度' }).click()
  await expect(page.getByRole('region', { name: '区间长度' })).toContainText('+3 天')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('region', { name: '区间长度' })).toHaveCount(0)
})

test.describe('touch calendar', () => {
  test.use({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true })
  test('a cancelled touch drag stops scrolling without opening the range menu', async ({ page, context }) => {
    await openCalendar(page)
    const input = await context.newCDPSession(page)
    const start = cell(page, '2025-07-15')
    const origin = await center(start)
    await input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [origin] })
    const select = page.getByRole('menuitem', { name: '选择模式' })
    await expect(select).toBeVisible()
    await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await select.tap()
    const scroll = page.locator('[data-calendar-scroll]')
    const area = (await scroll.boundingBox())!
    const top = () => scroll.evaluate(el => el.scrollTop)
    const before = await top()
    const content = (await page.locator('#main-content').boundingBox())!
    const edge = Math.min(area.y + area.height, content.y + content.height) - 4
    await input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [origin] })
    await input.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: origin.x, y: edge }] })
    await expect.poll(top).toBeGreaterThan(before)
    await input.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] })
    const stopped = await top()
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
    expect(await top()).toBe(stopped)
    await expect(page.getByRole('menu')).toHaveCount(0)
    await expect(page.locator('[data-range=true]')).toHaveCount(1)
  })

  test('long-press opens the date menu and a second touch drag selects across dates', async ({ page, context }) => {
    await openCalendar(page)
    const input = await context.newCDPSession(page)
    const start = await center(cell(page, '2025-07-10'))
    await input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] })
    await expect(page.getByRole('menuitem', { name: '选择模式' })).toBeVisible()
    await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await page.getByRole('menuitem', { name: '选择模式' }).tap()
    const end = await center(cell(page, '2025-07-12'))
    const origin = await center(cell(page, '2025-07-10'))
    await input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [origin] })
    await input.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [end] })
    await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await page.getByRole('menuitem', { name: '计算区间长度' }).tap()
    await expect(page.getByRole('region', { name: '区间长度' })).toContainText('+3 天')
    await page.getByRole('button', { name: /切换语言/ }).click()
    await page.getByRole('menuitemradio', { name: 'English' }).click()
    const card = page.getByRole('region', { name: 'Day overview' })
    await expect(card).toContainText('Islamic civil calendar')
    const gridBounds = (await page.getByRole('grid').boundingBox())!
    expect((await card.boundingBox())!.y).toBeGreaterThanOrEqual(gridBounds.y + gridBounds.height)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  })
})
