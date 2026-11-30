# 工具开发指南

单页工具可以从 `pnpm create:tool <id>` 开始。工作区发现 `tools/<id>/tool.json`，构建套件把 `src/plugin.tsx` 暴露为 Federation 入口。新增包后运行 `pnpm install`，用 `pnpm playground <id>` 打开同一套宿主环境。已有开发服务需要重启以发现新包。

## 目录建议

```text
tools/my-tool/
├── tool.json
├── package.json
├── vite.config.ts
├── src/
│   ├── plugin.tsx          # 插件入口，或直接定义唯一页面
│   ├── routes/             # 页面、共享布局
│   ├── lang/               # 工具自己的词典和 useI18n
│   ├── compute.ts          # 与 React 无关的计算逻辑
│   └── tool.css            # 工具专属样式
└── tests/
```

`routes/` 和 `lang/` 按需建立，工具内部的文件名和分层由作者决定。Base64 将单页和分语言词典拆开；Hash 将两页放在同一布局下，并将耗时计算交给 Worker；示例工具直接在入口声明路由树。[Base64](../tools/base64/src/plugin.tsx) · [Hash](../tools/hash/src/plugin.tsx) · [示例工具](../tools/example-tool/src/plugin.tsx)

## 页面与路由

单页入口可直接写成 `export default defineTool(Page)`。组件内部调用 `useToolHost()` 获取当前工具的元数据及宿主能力，调用 `useToolLocale()` 订阅语言。多页工具在一个地方声明路由树。下面的示例在 `/tools/my-tool/items/42` 显示编号 42。

```tsx
import { defineTool, Link, Outlet, useParams } from '@sloppy/tools-dev-sdk'

function Layout() { return <Outlet /> }
function List() { return <Link to="items/42">查看条目 42</Link> }
function Detail() {
  const { id } = useParams()
  return <><h1>条目 {id}</h1><Link to="..">返回列表</Link></>
}

export default defineTool({
  routes: [{
    Component: Layout,
    children: [
      { index: true, Component: List },
      { path: 'items/:id', Component: Detail },
    ],
  }],
})
```

- 从 SDK 导入 `Link`、`NavLink`、`Outlet` 和路由 hooks。宿主与 playground 负责挂载 Router。工具内的 `/` 指向工具首页，`..` 默认按路由层级解析，也可传 `relative="path"`。
- `useNavigate()` 支持跳转、`replace` 和历史前进后退。通过 `useLocation()` 读取工具内路径、查询串和 URL 片段，通过 `useSearchParams()` 维护可分享的筛选条件。跨工具导航使用宿主接口，例如 `host.navigate(toolPath('base64'))`。
- `tool.json.pages` 可为页面提供双语面包屑文案。新页面只需注册一次路由。动态段用 `:id`，通配段用 `*`。使用 `activate(host)` 建立的插件级订阅应返回清理函数。页面级 Worker 和监听器在页面卸载时释放。

## 语言与本地化

每个工具自行拥有词典，默认词典决定消息键及插值参数的 TypeScript 类型。工具内的词条名可与其他工具相同。

```tsx
import { createToolI18n } from '@sloppy/tools-dev-sdk'

const { useI18n, forLocale } = createToolI18n({
  defaultLocale: 'zh-CN',
  messages: {
    'zh-CN': { items: '共 {count} 项' },
    en: { items: '{count} items' },
  },
})

function Total({ count }: { count: number }) {
  const { t, formatNumber } = useI18n()
  return <span>{t('items', { count: formatNumber(count) })}</span>
}
```

`useI18n()` 自动跟随宿主语言，`useI18n('en-GB')` 可覆盖单个视图。译文按精确语言标签、父语言、默认词典的顺序查找。`formatNumber` 和 `formatDate` 接受原生 Intl 选项。React 之外可使用 `forLocale('en').t(...)`。拆分词典文件时，为默认词典添加 `as const` 可以保留占位符类型。工具也可仅订阅 `useToolLocale()` 并继续使用自己的本地化库。

## 选择状态的生命周期

| 需求 | 用法 | 离开工具再返回 |
| --- | --- | --- |
| 临时输入、密码、计算结果 | React `useState` 或工具自己的状态管理 | React 页面状态随卸载释放；自有 store 由工具决定生命周期 |
| 保留一个选项或部分草稿 | `useToolState('format', 'standard')` | 恢复该命名切片 |
| 保留完整编辑模型 | `useToolState('editor', () => initialModel)` | 恢复整个模型；用函数更新局部字段 |

```tsx
function WrapOption() {
  const [editor, setEditor] = useToolState('editor', () => ({ tab: 'preview', wordWrap: true }))
  return <button
    aria-pressed={editor.wordWrap}
    onClick={() => setEditor(previous => ({ ...previous, wordWrap: !previous.wordWrap }))}
  >自动换行</button>
}
```

宿主按注册清单的工具 ID 分配独立内存。相同工具的多个页面或组件订阅相同的 key 时共享更新；不同工具各自拥有同名 key。一个 key 在工具内应对应稳定的值类型与初始值，对象或数组采用不可变更新。通过 `host.state.clear('editor')` 可重置一个切片，`host.state.clear()` 可重置当前工具的全部托管状态。

组件之外可在 `activate(host)` 中用 `host.state.slice(key, initial)` 获取同一切片的 `getSnapshot`、`set` 和 `subscribe`。返回 `subscribe` 提供的取消函数可在工具离开时解除订阅。托管值留在本次标签页的宿主内存里，整页刷新或新开标签页从初始值开始。此隔离面向同页运行的可信插件，各 remote 共享浏览器的 JavaScript 环境。

## 组件、表单与反馈

可从 UI SDK 导入控件、字段配置和组合原语。工具组件调用 `useHostUI()` 即可使用宿主弹窗和通知。示例工具提供了可运行的表单与嵌套弹窗页面。[UI SDK 开发指南](ui-sdk.md)

## 开发期协议与工具发布

目前宿主和工具使用同一个内部开发协议 v1，路由、会话状态和宿主反馈都可直接使用。`tool.json` 中的 `apiVersion` 可以省略，默认值为 `1`。

`tool.json` 中的 `version` 是工具自身的发布版本，决定静态资源目录 `plugins/<id>/<version>/`。更新工具时，调整该工具的 `version`，上传新目录的资源，然后更新注册清单。

开发套件已配置宿主和 remote 共享 React 和 SDK 上下文。自定义构建时应沿用此共享配置。生产静态服务器需将浏览器直接访问的工具页面路径交给宿主，包括动态子路由。插件资源目录保留真实的 404 响应。[独立发布步骤](../README.md#静态构建与独立发布)
