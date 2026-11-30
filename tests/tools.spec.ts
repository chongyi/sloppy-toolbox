import { expect, test } from '@playwright/test'

test('Base64 handles Unicode, URL-safe text, invalid input and a live language change', async ({
  page,
}) => {
  await page.goto('/tools/base64')
  const input = page.getByRole('textbox', { name: 'UTF-8 文本' })
  await input.fill('🙂')
  await page.getByRole('button', { name: '编码文本', exact: true }).click()
  await expect(page.getByLabel('转换结果')).toHaveValue('8J+Zgg==')

  await page.getByRole('combobox', { name: '编码格式' }).selectOption('url')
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

  await page.getByRole('combobox', { name: '算法' }).selectOption('MD5')
  await page.getByRole('button', { name: '计算摘要' }).click()
  await expect(page.getByLabel('摘要结果')).toHaveValue('900150983cd24fb0d6963f7d28e17f72')

  await page.getByRole('link', { name: '密码哈希', exact: true }).click()
  await expect(page).toHaveURL(/\/tools\/hash\/password$/)
  const password = page.getByLabel('密码', { exact: true })

  for (const format of ['Argon2id', 'bcrypt']) {
    await page.getByRole('button', { name: '生成', exact: true }).click()
    await page.getByRole('combobox', { name: '算法' }).selectOption(format)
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
