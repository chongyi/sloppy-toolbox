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
│   ├── lang/
│   │   ├── zh-cn.ts        # 简体中文界面文案
│   │   ├── en.ts           # 英文界面文案
│   │   └── index.ts        # 注册词典并导出 useI18n
│   ├── compute.ts          # 与 React 无关的计算逻辑
│   └── tool.css            # 工具专属样式
└── tests/
```

脚手架会创建 `src/lang/` 和两个空词典。工具按页面数量决定是否拆分 `routes/`。Hash 的两个页面共用一套词典和布局，耗时计算交给 Worker。[Hash 工具](../tools/hash/src/plugin.tsx)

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

宿主、UI SDK 和每个工具都在各自的 `src/lang/` 中维护界面文案。一种语言对应一个默认导出的 TypeScript 文件，文件名使用小写语言标签，例如 `zh-cn.ts`。注册时使用规范语言标签 `zh-CN`，用于匹配用户偏好和 Intl 格式化。

```ts
// src/lang/zh-cn.ts
export default { items: '共 {count} 项' } as const
```

```ts
// src/lang/en.ts
export default { items: '{count} items' } as const
```

```ts
// src/lang/index.ts
import { createToolI18n } from '@sloppy/tools-dev-sdk'
import zhCN from './zh-cn'
import en from './en'

export const { useI18n, forLocale } = createToolI18n({
  defaultLocale: 'zh-CN',
  messages: { 'zh-CN': zhCN, en },
})
```

```tsx
// src/routes/Total.tsx
import { useI18n } from '../lang'

function Total({ count }: { count: number }) {
  const { t, formatNumber } = useI18n()
  return <span>{t('items', { count: formatNumber(count) })}</span>
}
```

给工具增加一种语言时，例如法语，添加 `src/lang/fr.ts` 并在同目录的 `index.ts` 注册 `fr`。组件继续按键取词。默认词典的 `as const` 保留了插值参数的类型。`useI18n()` 跟随宿主语言，`useI18n('fr')` 可覆盖单个视图。译文依次查找精确语言、父语言和默认词典。React 之外可用 `forLocale('en').t(...)`。`formatNumber` 和 `formatDate` 接受原生 Intl 选项。

宿主的语言菜单从宿主词典读取每种语言的自称。扩充整站支持的语言时，同步更新 SDK 的 `Locale`、宿主及 UI SDK 的词典注册，以及清单和目录中的对应译名。`tool.json` 中的名称、描述、分类和面包屑供宿主在加载工具代码前绘制导航。`catalog.json` 保存首页的专题和筛选名称，可独立发布。[宿主词典](../apps/main-app/src/lang/index.ts) · [UI SDK 词典](../packages/ui-sdk/src/lang/index.ts)

## 窗体、视口与手势

工具挂载在宿主的可滚动内容区。宽度小于 768px，或宽度不超过 1024px 且高度不超过 500px 时，宿主将导航切换为底栏。调节窗口或展开侧栏时，工具可以用 `useToolViewport()` 订阅新的布局视口尺寸 `width`、`height`，导航模式 `navigationMode`，以及输入能力 `touch`、`hover`。普通分栏优先使用 UI SDK 的容器组件。

`contentRect` 给出工具可见区域与浏览器可见视口相交后的矩形，单位为 CSS 像素。用它的 `top` 和 `bottom` 与 `PointerEvent.clientY` 比较，可以在拖到工具边缘时滚动内容。软键盘或页面缩放引起的可见范围变化也会更新该矩形。React 以外可以用 `host.viewport.getSnapshot()` 读取，用 `host.viewport.subscribe(listener)` 订阅并取得清理函数。

页面可以向窗体声明标题和操作。使用工具当前语言提供标签，并为每个操作分配稳定的 ID。宿主在宽屏直接呈现按钮，在底栏模式下收纳到「页面操作」菜单，离开页面后恢复清单标题。

```tsx
import { useState } from 'react'
import { useWindowHeader } from '@sloppy/tools-dev-sdk'

function Editor({ title, saveLabel, save }: {
  title: string; saveLabel: string; save: (text: string) => void
}) {
  const [draft, setDraft] = useState('')
  useWindowHeader({
    title,
    actions: [{ id: 'save', label: saveLabel, disabled: !draft, onSelect: () => save(draft) }],
  })
  return <textarea value={draft} onChange={event => setDraft(event.target.value)} aria-label={title} />
}
```

- 用 `useDrag({ onStart, onMove, onRelease, onCancel })` 为移动手柄添加拖动。将返回的 `bind` 展开到手柄，给手柄设置 `touch-action: none`。回调中的 `clientX/Y` 用于检测指针下的放置目标，`deltaX/Y` 是相对按下位置的总偏移。在移动回调预览，释放时提交，取消时撤销预览。主页的星标排序通过 `host.moveFavorite(id, targetId)` 将工具移到目标原先的位置。
- 用 `usePanZoom({ onTransform, exclude })` 处理画布平移和缩放。将返回的 `ref` 绑定到设置了 `touch-action: none` 的画布，用 `exclude` 排除浮动控件。每次变换将画布坐标 `from` 处的内容移动至 `to`，并乘以增量缩放比例 `scale`。工具决定自己的缩放范围和世界坐标边界，画布外的页面继续使用原生手势。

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

可从 UI SDK 导入控件、字段配置和组合原语。工具组件调用 `useHostUI()` 即可使用宿主弹窗、通知和右键菜单。示例工具提供了可运行的表单与嵌套弹窗页面，万年历演示了通过右键、长按和键盘打开菜单。[UI SDK 开发指南](ui-sdk.md#右键菜单)

## 开发期协议与工具发布

目前宿主和工具使用同一个内部开发协议 v1，路由、会话状态和宿主反馈都可直接使用。`tool.json` 中的 `apiVersion` 可以省略，默认值为 `1`。

`tool.json` 中的 `version` 是工具自身的发布版本，决定静态资源目录 `plugins/<id>/<version>/`。更新工具时，调整该工具的 `version`，上传新目录的资源，然后更新注册清单。

开发套件已配置宿主和 remote 共享 React 和 SDK 上下文。自定义构建时应沿用此共享配置。生产静态服务器需将浏览器直接访问的工具页面路径交给宿主，包括动态子路由。插件资源目录保留真实的 404 响应。[独立发布步骤](../README.md#静态构建与独立发布)
