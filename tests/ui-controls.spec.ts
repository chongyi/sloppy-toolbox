import { expect, test } from '@playwright/test'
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
