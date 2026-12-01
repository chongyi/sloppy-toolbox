import { expect, test, type Locator, type Page } from '@playwright/test'

test.use({ timezoneId: 'UTC' })

async function openMap(page: Page) {
  await page.goto('/tools/date-time')
  const map = page.getByRole('group', { name: '世界时区地图' })
  await map.scrollIntoViewIfNeeded()
  return map
}

async function view(map: Locator) {
  return (await map.getAttribute('viewBox'))!.split(' ').map(Number)
}

test('trackpad pinch zooms at the cursor and two-axis scrolling pans only inside the map', async ({ page }) => {
  const map = await openMap(page)
  const box = (await map.boundingBox())!
  const viewport = page.locator('#main-content')
  const scrollTop = () => viewport.evaluate(el => el.scrollTop)
  const beforeScroll = await scrollTop()
  const [x, y, width, height] = await view(map)
  const anchor = { x: 0.65, y: 0.55 }
  await page.mouse.move(box.x + box.width * anchor.x, box.y + box.height * anchor.y)
  await page.keyboard.down('Control')
  await page.mouse.wheel(0, -70)
  await page.keyboard.up('Control')
  await expect.poll(async () => (await view(map))[2]).toBeLessThan(width)
  const [zoomX, zoomY, zoomWidth, zoomHeight] = await view(map)
  expect(Math.abs(zoomX + anchor.x * zoomWidth - x - anchor.x * width)).toBeLessThan(width / box.width * 2)
  expect(Math.abs(zoomY + anchor.y * zoomHeight - y - anchor.y * height)).toBeLessThan(height / box.height * 2)
  await page.mouse.wheel(48, 36)
  await expect.poll(async () => (await view(map))[0]).toBeGreaterThan(zoomX)
  const [, panY, panWidth] = await view(map)
  expect(panY).toBeGreaterThan(zoomY)
  expect(panWidth).toBe(zoomWidth)
  expect(await scrollTop()).toBe(beforeScroll)
  await page.locator('.dt-atlas-details').hover()
  const outsideScroll = await scrollTop()
  const afterPan = await view(map)
  await page.mouse.wheel(0, 150)
  await expect.poll(scrollTop).toBeGreaterThan(outsideScroll)
  expect(await view(map)).toEqual(afterPan)
})

test('narrowing the window at minimum zoom refits the world before the next drag', async ({ page }) => {
  const map = await openMap(page)
  const zoomOut = page.getByRole('button', { name: '缩小地图' })
  await zoomOut.click()
  await expect(zoomOut).toBeDisabled()
  const wide = await view(map)
  await page.setViewportSize({ width: 360, height: 780 })
  await map.scrollIntoViewIfNeeded()
  await expect.poll(async () => (await view(map))[2]).toBeLessThan(wide[2])
  const narrow = await view(map)
  expect(narrow[3]).toBeCloseTo(wide[3], 4)
  const box = (await map.boundingBox())!
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 6, y + 6)
  await page.mouse.up()
  const afterDrag = await view(map)
  expect(afterDrag[2]).toBeCloseTo(narrow[2], 4)
  expect(afterDrag[3]).toBeCloseTo(narrow[3], 4)
})

test('landscape phones leave room to scroll outside the gesture surface', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 })
  const map = await openMap(page)
  const content = (await page.locator('#main-content').boundingBox())!
  const box = (await map.boundingBox())!
  expect(box.height + 44).toBeLessThanOrEqual(content.height)
  await expect(page.getByRole('button', { name: '放大地图' })).toBeInViewport({ ratio: 1 })
  const controls = (await page.locator('.dt-atlas-controls').boundingBox())!
  for (const city of await page.locator('.dt-atlas-label').all()) {
    const label = (await city.boundingBox())!
    expect(label.x + label.width <= controls.x || label.y >= controls.y + controls.height).toBe(true)
  }
})

test.describe('touchscreen map', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

  test('pinch, continue panning with one finger, cancel, and tap a city', async ({ page, context }) => {
    const map = await openMap(page)
    const box = (await map.boundingBox())!
    const center = { x: box.x + box.width / 2, y: box.y + box.height * 0.6 }
    const left = { id: 1, x: center.x - 30, y: center.y }
    const right = { id: 2, x: center.x + 30, y: center.y }
    const selected = page.getByRole('combobox', { name: '地图选中时区' })
    const initialSelection = await selected.inputValue()
    const before = await view(map)
    const input = await context.newCDPSession(page)
    await map.evaluate(element => {
      element.addEventListener('pointerdown', event => {
        if (event instanceof PointerEvent && !event.isPrimary) element.dataset.secondPointer = String(event.pointerId)
      }, true)
    })
    await input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [left, right] })
    left.x -= 30
    right.x += 30
    await input.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [left, right] })
    await expect.poll(async () => (await view(map))[2]).toBeCloseTo(before[2] / 2, -1)
    const afterZoom = await view(map)
    // CDP ends all contacts together. Deliver the DOM release for just the second finger.
    const secondPointer = await map.getAttribute('data-second-pointer')
    expect(secondPointer).toBeTruthy()
    await map.dispatchEvent('pointerup', { pointerId: Number(secondPointer), pointerType: 'touch' })
    left.x += 24
    left.y += 18
    await input.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [left] })
    await expect.poll(async () => (await view(map))[0]).toBeLessThan(afterZoom[0])
    const afterPan = await view(map)
    expect(afterPan[1]).toBeLessThan(afterZoom[1])
    expect(afterPan[2]).toBeCloseTo(afterZoom[2], 4)
    await input.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] })
    await expect(page.locator('.dt-atlas-frame')).toHaveAttribute('data-dragging', 'false')
    await expect(selected).toHaveValue(initialSelection)
    expect(await page.evaluate(() => window.visualViewport!.scale)).toBe(1)

    await page.getByRole('button', { name: '恢复地图视野' }).tap()
    const city = page.locator('.dt-atlas-label').first()
    const cityZone = (await city.getAttribute('data-zone'))!
    const label = (await city.boundingBox())!
    const finger = { x: label.x + label.width / 2, y: label.y + label.height / 2 }
    await input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [finger] })
    await input.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: finger.x, y: finger.y + 24 }] })
    await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect(selected).toHaveValue(initialSelection)
    await page.getByRole('button', { name: '恢复地图视野' }).tap()
    await city.tap()
    await expect(selected).toHaveValue(cityZone)
  })
})
