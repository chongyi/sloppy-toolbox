# Sloppy Toolbox

用于浏览器的在线工具工作台。主页、Base64 编解码、文本长度计算和哈希分别是独立的 Module Federation 插件。工具运算在设备上完成，中英文偏好、星标和最近使用记录存储在浏览器本地。

## 本地运行

使用 Node.js 22.18 或更高版本和 pnpm 10.27。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

开发站点默认在 `http://localhost:5173`。独立开发示例可运行 `pnpm playground`，开发指定插件可运行 `pnpm playground hash`。Playground 默认在 `http://localhost:5270`，使用与主站相同的宿主契约。

## 新增工具

以 `tools/example-tool` 为起点，在 `tools/<id>` 创建独立包。目录名与清单 ID 一致。创建或新增 workspace 依赖后运行 `pnpm install`，重启开发服务以发现新包。

1. 在 `tool.json` 声明稳定 ID、双语名称、发布版本、SDK 主版本、分类路径及页面。分类可以任意嵌套。默认页使用空路径，子页如 `password` 可直接访问 `/tools/<id>/password`。
2. 在 `src/plugin.tsx` 默认导出 `defineTool({ pages })`。页面接收 `host`，通过 `useHost(host)` 订阅语言与偏好，通过 `host.navigate` 导航。插件级订阅可在 `activate(host)` 创建，并返回清理函数。页面级 Worker 和事件监听器在页面卸载时释放。
3. 使用 `@sloppy/ui-sdk` 的组件和设计令牌。工具的专属样式由插件入口引入；使用自己命名的类以避免全局选择器影响其他工具。
4. 在包的 Vite 配置中导出 `defineToolConfig(import.meta.url)`。运行 `pnpm --filter @sloppy/tool-<id> build` 即可独立生成工具的 `dist/`。

工具可以在自己的样式入口编译 Tailwind utilities。将下列内容放入工具的 `src/tool.css` 并在插件入口导入，可将工具新增的类随该版本发布。

```css
@import "@sloppy/plugin-build-kit/utilities.css" source(none);
@source ".";
```

主页的编辑分类位于 `apps/main-app/public/catalog.json`，通过 SDK 的 `loadCatalog` 读取。维度、专题和顺序均按工具 ID 编排，与侧栏的注册分类独立。正式工具会自动出现在全部工具中。示例工具默认只在 playground 出现。

## 静态构建与独立发布

```sh
pnpm build
pnpm preview
```

预览默认使用 `http://localhost:4173`。将根目录的 `dist/` 部署到同一站点的根路径。静态服务器对 `/tools/…` 的页面访问返回 `index.html`；不存在的 JS、CSS、Worker 及其他资源应返回 404。生产环境使用 HTTPS，以支持剪贴板等浏览器能力。

以更新 Base64 为例，先调整工具清单的 `version`，再运行以下命令。

```sh
pnpm --filter @sloppy/tool-base64 build
```

把 `tools/base64/dist/` 的内容发布到站点的 `plugins/base64/<version>/`，保留旧版本目录供已打开的页面使用。接下来在本地取得当前线上 `registry.json`，仅更新该工具条目，再上传新清单。

```sh
pnpm registry --add base64 --output ./dist/registry.json
```

刷新页面后即可加载新版本。回滚时将注册条目指回旧入口。整站发布可用 `pnpm registry --output ./dist/registry.json` 根据当前工作区生成全量清单。为清单及 `catalog.json` 启用重新验证，为按版本发布的插件资源设置长期缓存。

## 验证

```sh
pnpm typecheck
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

有本机 Google Chrome 时也可运行 `PLAYWRIGHT_CHANNEL=chrome pnpm test:e2e`。端到端测试直接加载生产构建，检查延迟加载、导航与状态持久化、插件故障恢复以及 Worker 中的实际计算。
