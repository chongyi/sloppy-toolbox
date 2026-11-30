import { expect, test } from '@playwright/test'

test('Base64 handles Unicode, URL-safe text, invalid input and a live language change', async ({
  page,
}) => {
  await page.goto('/tools/base64')
  const input = page.getByRole('textbox', { name: 'UTF-8 文本' })
  await input.fill('🙂')
  await page.getByRole('button', { name: '编码文本', exact: true }).click()
  await expect(page.getByLabel('转换结果')).toHaveValue('8J+Zgg==')

  await page.getByRole('combobox', { name: '编码格式' }).click()
  await page.getByRole('option', { name: 'Base64URL', exact: true }).click()
  await page.getByRole('button', { name: '切换语言', exact: false }).click()
  await page.getByRole('menuitemradio', { name: 'English' }).click()
  await expect(page.getByLabel('UTF-8 text')).toHaveValue('🙂')
  await page.getByRole('button', { name: 'Encode text', exact: true }).click()
  await expect(page.getByLabel('Result')).toHaveValue('8J-Zgg')

  await page.getByRole('button', { name: 'Decode', exact: true }).click()
  const encoded = page.getByRole('textbox', { name: 'Base64 input' })
  await expect(encoded).toHaveValue('8J-Zgg')
  await page.getByRole('button', { name: 'Decode text', exact: true }).click()
  await expect(page.getByLabel('Result')).toHaveValue('🙂')

  await encoded.fill('%')
  await page.getByRole('button', { name: 'Decode text', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Base64 format')
  await expect(page.getByLabel('Result')).toHaveValue('')

  await page.reload()
  await expect(page.getByRole('button', { name: /Change language/ })).toBeVisible()
  await expect(page.getByLabel('UTF-8 text')).toHaveValue('')
})

test('text statistics reflect graphemes, code points, code units, UTF-8 bytes and lines', async ({
  page,
}) => {
  await page.goto('/tools/text-length')
  await page.getByLabel('输入文本').fill('e\u0301👩‍💻\n文')

  const stats = page.getByRole('definition')
  await expect(stats).toHaveCount(5)

  const metrics = {
    可见字符: '4',
    'UTF-8 字节': '18',
    行数: '2',
    'Unicode 码点': '7',
    'UTF-16 单元': '9',
  }
  for (const [name, value] of Object.entries(metrics)) {
    const metric = page
      .locator('dl > div')
      .filter({ has: page.getByRole('term').filter({ hasText: name }) })
    await expect(metric.getByRole('definition')).toHaveText(value)
  }
})

test('an empty digest is valid and copying it reports success through the host', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/tools/hash')
  await page.getByRole('button', { name: '计算摘要' }).click()
  const emptyDigest = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
  await expect(page.getByLabel('摘要结果')).toHaveValue(emptyDigest)
  await page.bringToFront()
  await page.getByRole('button', { name: '复制', exact: true }).click()
  await expect(page.getByText('已复制哈希值。', { exact: true })).toBeVisible()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(emptyDigest)
})

test('cancel stops the active verification worker and restores the submit button', async ({ page }) => {
  await page.goto('/tools/hash/password')
  await page.getByRole('button', { name: '验证', exact: true }).click()
  await page.getByLabel('密码', { exact: true }).fill('example')
  // A valid bcrypt work factor keeps the real worker busy long enough to exercise cancellation.
  await page.getByLabel('密码哈希值').fill('$2a$16$......................l1XSNFn5st7YRu7nLPqEN/DhM8c5z5.')
  const started = page.waitForEvent('worker')
  await page.getByRole('button', { name: '验证密码', exact: true }).click()
  const worker = await started
  const stopped = worker.waitForEvent('close')
  await page.getByRole('button', { name: '取消', exact: true }).click()
  await stopped
  await expect(page.getByRole('button', { name: '验证密码', exact: true })).toBeEnabled()
  await expect(page.getByText(/密码(不)?匹配。/)).toHaveCount(0)
})

test('text digests and password hashes work in real workers and support browser history', async ({
  page,
}) => {
  await page.goto('/tools/hash')
  await page.getByLabel('UTF-8 文本').fill('abc')

  const digestWorker = page.waitForEvent('worker')
  await page.getByRole('button', { name: '计算摘要' }).click()
  await digestWorker
  await expect(page.getByLabel('摘要结果')).toHaveValue(
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
  )

  await page.getByRole('combobox', { name: '算法' }).click()
  await page.getByRole('option', { name: 'MD5', exact: true }).click()
  await page.getByRole('button', { name: '计算摘要' }).click()
  await expect(page.getByLabel('摘要结果')).toHaveValue('900150983cd24fb0d6963f7d28e17f72')

  await page.getByRole('link', { name: '密码哈希', exact: true }).click()
  await expect(page).toHaveURL(/\/tools\/hash\/password$/)
  const password = page.getByLabel('密码', { exact: true })

  for (const format of ['Argon2id', 'bcrypt']) {
    await page.getByRole('button', { name: '生成', exact: true }).click()
    await page.getByRole('combobox', { name: '算法' }).click()
    await page.getByRole('option', { name: format, exact: true }).click()
    await password.fill('测试 · test')
    await page.getByRole('button', { name: '生成密码哈希' }).click()
    const output = page.getByLabel('密码哈希值', { exact: true })
    await expect(output).toHaveValue(format === 'Argon2id' ? /^\$argon2id\$/ : /^\$2[aby]\$/)

    await page.getByRole('button', { name: '验证', exact: true }).click()
    await page.getByRole('button', { name: '验证密码', exact: true }).click()
    await expect(page.getByRole('status')).toHaveText('密码匹配。')

    await password.fill('different')
    await page.getByRole('button', { name: '验证密码', exact: true }).click()
    await expect(page.getByRole('status')).toHaveText('密码不匹配。')
  }

  await page.goBack()
  await expect(page).toHaveURL(/\/tools\/hash$/)
  await expect(page.getByRole('button', { name: '计算摘要' })).toBeVisible()
  await page.goForward()
  await expect(page).toHaveURL(/\/tools\/hash\/password$/)
  await expect(page.getByRole('button', { name: '生成密码哈希' })).toBeVisible()
})
