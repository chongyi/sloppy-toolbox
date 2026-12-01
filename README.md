# Sloppy Toolbox

用于浏览器的在线工具工作台。主页、Base64 编解码、文本长度计算、哈希和日期与时间分别是独立的 Module Federation 插件。工具运算在设备上完成，中英文偏好、星标和最近使用记录存储在浏览器本地。

## 本地运行

使用 Node.js 22.18 或更高版本和 pnpm 10.27。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

开发站点默认在 `http://localhost:5173`。独立开发示例可运行 `pnpm playground`，开发指定插件可运行 `pnpm playground hash`。Playground 默认在 `http://localhost:5270`，使用与主站相同的宿主契约。

## 新增工具

可用脚手架生成最小工具包，然后直接在 playground 开发。

```sh
pnpm create:tool json-viewer --zh "JSON 查看器" --en "JSON viewer"
pnpm install
pnpm playground json-viewer
```

单页工具只需从入口导出 `defineTool(Page)`。目前工具 API 处于内部开发阶段，统一使用 v1。工具清单可以省略 `apiVersion`，默认值为 `1`。多页工具可声明相对路由，组件可按需使用翻译、会话状态和宿主反馈。[工具开发指南](docs/tool-development.md) · [UI SDK 开发指南](docs/ui-sdk.md)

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
