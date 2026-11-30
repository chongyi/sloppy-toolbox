import { expect, test } from '@playwright/test'

test('only opted-in slices survive navigation and tool IDs isolate identical keys', async ({ page, context }) => {
  await page.goto('/tools/base64')
  const navigation = page.getByRole('navigation', { name: '工具导航' })
  const format = page.getByRole('combobox', { name: '编码格式' })
  const input = page.getByRole('textbox', { name: 'UTF-8 文本' })
  await format.selectOption('url')
  await input.fill('临时输入')
  await navigation.getByRole('link', { name: '哈希工具' }).click()

  const algorithm = page.getByRole('combobox', { name: '算法' })
  await expect(algorithm).toHaveValue('SHA-256')
  await algorithm.selectOption('MD5')
  await page.getByRole('link', { name: '密码哈希', exact: true }).click()
  await page.getByLabel('密码', { exact: true }).fill('unsaved-password')
  await navigation.getByRole('link', { name: 'Base64 编解码' }).click()
  await expect(format).toHaveValue('url')
  await expect(input).toHaveValue('')

  // A second tab shares site preferences but starts its own plugin session.
  const tab = await context.newPage()
  await tab.goto('/tools/base64')
  await expect(tab.getByRole('combobox', { name: '编码格式' })).toHaveValue('standard')
  await tab.close()

  await page.goBack()
  await expect(page.getByLabel('密码', { exact: true })).toHaveValue('')
  await page.getByRole('link', { name: '文本摘要', exact: true }).click()
  await expect(algorithm).toHaveValue('MD5')
  await page.reload()
  await expect(algorithm).toHaveValue('SHA-256')
  const stored = await page.evaluate(() => JSON.stringify(localStorage))
  expect(stored).not.toContain('unsaved-password')
  expect(stored).not.toContain('临时输入')
  expect(stored).not.toContain('MD5')
})
