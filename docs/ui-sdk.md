# 组件、表单与宿主反馈

在仓库根目录运行 `pnpm playground example-tool`，打开示例工具的「表单与反馈」。示例可直接在浏览器内切换语言，试用配置式表单、搜索多选、带二次确认的编辑弹窗和可更新通知。[演示页源码](../tools/example-tool/src/controls.tsx)

## 从选项渲染控件

从 `@sloppy/ui-sdk` 导入快捷组件。单选的 `onChange` 接收原始值，清除时收到 `undefined`。多选收到数组，清空后为 `[]`。用 `defaultValue` 初始化非受控组件，用 `value` 和 `onChange` 绑定自己的状态。

```tsx
import { useState } from 'react'
import { Select } from '@sloppy/ui-sdk'

function Formats() {
  const [formats, setFormats] = useState<(string | number)[]>([])
  return <Select multiple showSearch allowClear aria-label="输出格式"
    options={[{ label: '编码', options: [
      { label: '数字零', value: 0 }, { label: '文本零', value: '0' },
    ] }]}
    value={formats} onChange={setFormats} />
}
```

| 组件 | 快捷写法 |
| --- | --- |
| Select | `<Select options={[{ label: 'UTF-8', value: 'utf8' }]} />`。选项可设置 `disabled`。 |
| Tabs | `<Tabs items={[{ key: 'edit', label: '编辑', children: <Editor /> }]} />`。受控时传入 `activeKey` 和 `onChange`。 |
| Popover、Tooltip | `<Popover content={<Filters />}><Button>筛选</Button></Popover>`。Tooltip 沿用这一触发元素写法。 |
| ButtonGroup、InputGroup | `<ButtonGroup><Button>编码</Button><Button>解码</Button></ButtonGroup>`。输入组可传 `prefix`、`suffix` 并组合 `InputGroupInput` 或 `InputGroupTextarea`。 |
| Textarea | `<Textarea autoSize={{ minRows: 2, maxRows: 8 }} />`，支持原生属性和 ref。 |
| Progress | `<Progress value={60} aria-label="处理进度" />`，`value={null}` 表示进度未知。 |
| Switch、Slider | Switch 回传布尔值。Slider 回传数字，启用 `range` 后回传两个端点。可以传 `aria-label` 声明用途。 |

需要控制布局或触发行为时，通过组件子路径导入原语。例如在自己的工具栏中组合标签和内容面板。

```tsx
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@sloppy/ui-sdk/components/tabs'

<Tabs defaultValue="edit">
  <TabsList aria-label="工作模式"><TabsTrigger value="edit">编辑</TabsTrigger></TabsList>
  <TabsContent value="edit"><Editor /></TabsContent>
</Tabs>
```

同样的入口约定适用于 `select`、`combobox`、`popover`、`tooltip`、`button-group`、`input-group`、`textarea`、`slider`、`switch`、`progress` 和 `form`。宿主负责加载字体、主题令牌和基础样式。控件在自己的模块导入专属 CSS，构建套件将样式写入各工具的版本目录。工具作者按需从 SDK 导入组件即可。

## 响应式工具布局

`ToolPage` 提供与宿主主题一致的页面宽度和内边距，同时建立名为 `tool-page` 的 CSS 查询容器。`ResponsiveGrid` 根据分配到的宽度排成一、二或三栏，适用于工具页面及嵌入的小面板。组件从 `@sloppy/ui-sdk` 导入。

```tsx
<ToolPage>
  <ResponsiveGrid columns={2}>
    <InputPanel />
    <PreviewPanel />
  </ResponsiveGrid>
</ToolPage>
```

两栏布局在容器宽度达到 38rem 时展开。`columns={3}` 在 54rem 起展开第三栏。需要计算可见高度时可配合宿主视口订阅。[工具开发指南](tool-development.md#窗体视口与手势)

## 表单和状态

两种写法共用 React Hook Form 的校验、字段布局和提交行为。下面的配置也可改写为 JSX 子元素 `<Form.Text name="name" label="名称" rules={{ required: '请输入名称' }} />`。

```tsx
import { Form, type FormFieldSchema } from '@sloppy/ui-sdk'
import { useHostUI, useToolLocale } from '@sloppy/tools-dev-sdk'

type Values = { name: string }
const fields: FormFieldSchema<Values>[] = [
  { type: 'text', name: 'name', label: '名称', rules: { required: '请输入名称' } },
]

function NameForm() {
  const locale = useToolLocale()
  const { dialog } = useHostUI()
  return <Form<Values> locale={locale} initialValues={{ name: '' }}
    fields={fields} onFinish={async ({ name }) => {
      await dialog.alert({ title: name })
    }} />
}
```

- JSX 字段支持 `Form.Text`、`Password`、`Textarea`、`Select`、`Switch`、`Slider`。传入 `description` 显示字段帮助，`when={values => values.advanced}` 控制显示。隐藏字段会保留输入值，并在隐藏期间跳过内建校验。自定义控件用 `<Form.Item name="…" label="…" render={({ field }) => <MyInput {...field} />} />`。将 ref 与 ARIA 属性转发到实际控件，可让校验错误与键盘焦点正确关联。
- 需要调用表单方法时，使用 `const form = Form.useForm<Values>({ defaultValues: { name: '' } })`，并传给 `<Form form={form} ...>`。通过 `getValues`、`setValue`、`trigger`、`reset` 操作字段。需要在其他组件中显示变化时用 `form.watch` 订阅。
- `onFinish` 的 Promise 完成前，表单显示提交状态并拦截重复提交。使用 Worker 的工具可以传 `submitting={running}` 并提供 `onCancel={stopWorker}`。传 `actions={false}` 隐藏默认操作，或用 `actions={({ form, submitting }) => ...}` 替换按钮区。
- 表单值默认随页面卸载。若只想保留算法设置，可用 `useToolState('algorithm', 'sha256')` 取得值和更新函数，把该值写入表单初始值，并将更新函数传给该字段的 `onValueChange`。密码、输入和结果可继续保存在页面中。

## 宿主反馈与弹窗所有权

宿主反馈是开发期 v1 协议的一部分。宿主使用 `host.ui`，工具组件调用 `useHostUI()`。用户文案可以是字符串，或包含 `zh-CN`、`en` 的对象。按钮和关闭提示使用当前宿主语言。

```tsx
const { dialog, toast } = useHostUI()

async function rename() {
  const name = await dialog.prompt({ title: '新名称', inputLabel: '名称' })
  if (name === null) return
  if (await dialog.confirm({ title: '应用这个名称？' })) toast.success(name)
}
```

`alert` 在关闭时完成，`confirm` 返回布尔值，`prompt` 允许提交空字符串并在取消时返回 `null`。自定义弹窗通过 `status` 区分提交与取消，可以提交任意类型，包括 `null`。

```tsx
const result = await dialog.open<string>({
  title: '编辑名称',
  render: ({ submit, cancel, dialog }) => (
    <Form<{ name: string }> initialValues={{ name: currentName }}
      onFinish={({ name }) => submit(name)}
      actions={<>
        <Button type="submit">保存</Button>
        <Button variant="outline" onClick={async () => {
          if (await dialog.confirm({ title: '放弃编辑？' })) cancel()
        }}>放弃</Button>
      </>}>
      <Form.Text name="name" label="名称" />
    </Form>
  ),
})
if (result.status === 'submitted') setName(result.value)
```

独立请求按调用顺序显示。渲染函数参数中的 `dialog` 绑定当前父弹窗，子确认关闭后父表单保留输入并恢复焦点。工具的自定义内容通过 Portal 进入宿主容器，可以读取当前工具语言、会话状态和路由参数。示例中的 `currentName` 由打开弹窗的页面传入。要复用页面上的 React Hook Form 实例，同样显式传入 `form={form}`。

通知有 `info`、`success`、`warning`、`error` 和 `loading` 五种。长任务可以保留同一个句柄，完成后更新通知内容。

```tsx
const notice = toast.loading('正在处理')
try {
  await runTask()
  notice.update({ type: 'success', message: '处理完成' })
} catch {
  notice.update({ type: 'error', message: '处理失败' })
}
```

调用 `notice.dismiss()` 可主动关闭通知。离开工具后，宿主取消该工具显示中及排队中的弹窗，移除加载通知，旧句柄失效。已经显示的短通知按正常时限消失。工具自己启动的 Worker、网络请求或订阅仍由工具清理。

## 右键菜单

通过 `useHostUI().contextMenu.open()` 打开菜单。右键或长按时可以传视口坐标，键盘或按钮触发时可以传 DOM 元素。下面的「显示选项」按钮支持两种入口，选中后返回动作 ID。

```tsx
import { useState } from 'react'
import { useHostUI, type ContextMenuAnchor } from '@sloppy/tools-dev-sdk'

function DisplayOptions() {
  const { contextMenu } = useHostUI()
  const [compact, setCompact] = useState(false)

  async function choose(anchor: ContextMenuAnchor) {
    const action = await contextMenu.open({
      anchor,
      label: '显示选项',
      items: [
        { id: 'compact', label: '紧凑显示', disabled: compact },
        { id: 'comfortable', label: '宽松显示', disabled: !compact },
      ],
    })
    if (action !== null) setCompact(action === 'compact')
  }

  return <button type="button" aria-haspopup="menu"
    onClick={event => void choose(event.currentTarget)}
    onContextMenu={event => {
      event.preventDefault()
      event.currentTarget.focus()
      void choose({ x: event.clientX, y: event.clientY })
    }}>显示选项</button>
}
```

动作 ID 在同一棵菜单树内应唯一。使用 `{ type: 'separator' }` 插入分隔线，使用 `{ type: 'submenu', label, items }` 组合子菜单。菜单和条目的 `label` 可以是字符串或双语文案。可选的 `icon` 接受装饰性 SVG 图标组件，例如 Lucide 的 `Copy`，每条动作仍需提供文字。

宿主一次显示一份菜单。关闭、被新菜单替换或离开当前工具页面时，待处理的调用返回 `null`。菜单也可以从宿主弹窗内打开，按 Escape 会先关闭当前一级菜单。此接口属于内部开发协议 v1，独立发布依赖它的插件时，应先部署支持该接口的宿主，再更新插件注册清单。
