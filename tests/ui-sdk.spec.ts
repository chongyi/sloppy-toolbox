import { expect, test, type Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import manifest from '../tools/example-tool/tool.json' with { type: 'json' }

const directory = join(process.cwd(), 'tools/example-tool')
const base = `/plugins/${manifest.id}/${manifest.version}/`
const routePath = '/tools/example-tool/ui/remote-42'

// The example is independently built and registered after the production host build.
test.beforeAll(() => {
  execFileSync(process.execPath, [join(process.cwd(), 'node_modules/vite/bin/vite.js'), 'build'], {
    cwd: directory,
  })
})
test.beforeEach(async ({ page }) => {
  await page.route('**' + base + '**', route =>
    route.fulfill({
      path: join(directory, 'dist', new URL(route.request().url()).pathname.slice(base.length)),
    }),
  )
  await page.route('**/registry.json', async route => {
    const registry = await (await route.fetch()).json()
    await route.fulfill({
      json: {
        tools: [
          ...registry.tools,
          {
            ...manifest,
            remoteName: 'tool_example_tool',
            entry: base + 'remoteEntry.js',
          },
        ],
      },
    })
  })
})

async function chooseFormats(page: Page) {
  const preview = page.getByRole('region', { name: '输出预览' })
  await preview.getByRole('combobox', { name: '输出格式' }).click()
  await page.getByRole('option', { name: '数字 0', exact: true }).click()
  await page.getByRole('option', { name: '文本 "0"', exact: true }).click()
  await page.keyboard.press('Escape')
  return preview
}

test('field configuration preserves typed values and tracks an asynchronous submission', async ({
  page,
}) => {
  await page.goto(routePath)
  const preview = page.getByRole('region', { name: '输出预览' })
  await preview.getByRole('button', { name: '生成预览' }).click()
  await expect(preview.getByText('请选择输出格式')).toBeVisible()
  await expect(preview.getByRole('combobox', { name: '输出格式' })).toBeFocused()

  await chooseFormats(page)
  await preview.getByRole('button', { name: '生成预览' }).click()
  // The underlying form is hidden from the accessibility tree while its modal is open.
  await expect(page.locator('section[aria-label="输出预览"] form')).toHaveAttribute(
    'aria-busy',
    'true',
  )
  await expect(page.getByText('正在生成预览', { exact: true }).first()).toBeVisible()
  const confirm = page.getByRole('dialog', { name: '生成这份预览？' })
  await confirm.getByRole('button', { name: '确认', exact: true }).click()
  await expect(preview.locator('output')).toHaveText('[0,"0"]')
  await expect(page.getByText('预览已生成', { exact: true }).first()).toBeVisible()
  await expect(page.locator('.feedback-toast').filter({ hasText: '正在生成预览' })).toHaveCount(0)
})

test('JSX form validates, conditionally displays fields and preserves the parent dialog across confirmation', async ({
  page,
}) => {
  await page.goto(routePath)
  const settings = page.getByRole('region', { name: '预设设置' })
  const name = settings.getByRole('textbox', { name: '预设名称' })
  await settings.getByRole('button', { name: '保存预设' }).click()
  await expect(name).toBeFocused()
  await expect(name).toHaveAccessibleDescription('请输入预设名称')
  await settings.getByRole('switch', { name: '添加备注' }).press('Space')
  await expect(settings.getByRole('textbox', { name: '备注' })).toBeVisible()
  await name.fill('草稿')
  await settings.getByRole('button', { name: '保存预设' }).click()
  const opener = settings.getByRole('button', { name: '编辑预设' })
  await opener.click()
  const parent = page.getByRole('dialog', { name: '编辑预设' })
  await expect(parent.getByText(/项目 · remote-42/)).toBeVisible()
  const draft = parent.getByRole('textbox', { name: '预设名称' })
  await expect(draft).toHaveValue('草稿')
  await draft.fill('父表单的编辑')
  const formats = parent.getByRole('combobox', { name: '输出格式' })
  await formats.click()
  await expect(formats).toHaveAttribute('aria-expanded', 'true')
  await page.keyboard.press('Escape')
  await expect(formats).toHaveAttribute('aria-expanded', 'false')
  await expect(parent).toBeVisible()
  await formats.click()
  await page.keyboard.type('UTF')
  await expect(page.getByRole('option', { name: 'UTF-8' })).toBeVisible()
  await expect(page.getByRole('option', { name: '数字 0' })).toHaveCount(0)
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(parent.getByRole('button', { name: '移除 UTF-8' })).toBeVisible()
  await expect(formats).toHaveAttribute('aria-expanded', 'true')
  await page.keyboard.press('Escape')
  await expect(formats).toHaveAttribute('aria-expanded', 'false')
  const discard = parent.getByRole('button', { name: '放弃编辑' })
  await discard.click()
  const child = page.getByRole('dialog', { name: '放弃这次编辑？' })
  await child.getByRole('button', { name: '取消', exact: true }).click()
  await expect(discard).toBeFocused()
  await expect(draft).toHaveValue('父表单的编辑')
  await parent.getByRole('button', { name: '保存预设' }).click()
  await expect(parent).toHaveCount(0)
  await expect(opener).toBeFocused()
  await expect(page.getByText('已保存 · 父表单的编辑', { exact: true }).first()).toBeVisible()
})

test('navigation releases a remote dialog and its pending notification', async ({ page }) => {
  await page.goto('/tools/text-length')
  await page
    .getByRole('navigation', { name: '工具导航' })
    .getByRole('link', { name: '示例工具' })
    .click()
  await page.getByRole('link', { name: '表单与反馈' }).click()
  const preview = await chooseFormats(page)
  await preview.getByRole('button', { name: '生成预览' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.goBack()
  await page.goBack()
  await expect(page).toHaveURL(/\/tools\/text-length$/)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.locator('.feedback-toast').filter({ hasText: '正在生成预览' })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: '文本长度' })).toBeVisible()
})

test('remote controls and host feedback follow the active language and colour scheme', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto(routePath)
  await page.getByRole('button', { name: /切换语言/ }).click()
  await page.getByRole('menuitemradio', { name: 'English' }).click()
  await page.getByRole('button', { name: 'Edit preset' }).click()
  const editor = page.getByRole('dialog', { name: 'Edit preset' })
  await expect(editor.getByRole('textbox', { name: 'Preset name' })).toBeVisible()
  const background = () => editor.evaluate(el => getComputedStyle(el).backgroundColor)
  const dark = await background()
  await page.emulateMedia({ colorScheme: 'light' })
  await expect.poll(background).not.toBe(dark)
  await editor.getByRole('button', { name: 'Discard edits' }).click()
  await page
    .getByRole('dialog', { name: 'Discard these edits?' })
    .getByRole('button', { name: 'Cancel' })
    .click()
  await expect(editor.getByRole('button', { name: 'Discard edits' })).toBeFocused()
})
