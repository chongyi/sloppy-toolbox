import { federation } from '@module-federation/vite'
import tailwind from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import { configDirectory, discoverTools, readTool, registry } from './registry.mjs'

// 宿主负责渲染插件组件，两端需要共用同一个 React 实例才能使用 Hooks。
const shared = {
  react: { singleton: true, requiredVersion: '^19.2.0' },
  'react-dom': { singleton: true, requiredVersion: '^19.2.0' },
  '@sloppy/tools-dev-sdk': { singleton: true, requiredVersion: '^2.0.0' },
}

const playgroundCache = process.env.VITE_PLAYGROUND_TOOL
  ? 'node_modules/.vite-playground'
  : undefined

export function defineToolConfig(configUrl) {
  const root = configDirectory(configUrl)
  const tool = readTool(root)

  return defineConfig({
    root,
    cacheDir: playgroundCache,
    base: tool.base,
    publicDir: false,
    plugins: [
      federation({
        name: tool.remoteName,
        filename: 'remoteEntry.js',
        exposes: { './plugin': './src/plugin.tsx' },
        shared,
        shareStrategy: 'loaded-first',
        dts: false,
        bundleAllCSS: true,
        dev: { disableDynamicRemoteTypeHints: true },
      }),
      react(),
      tailwind(),
    ],
    server: { host: 'localhost', strictPort: true },
    build: {
      target: 'esnext',
      rolldownOptions: { input: resolve(root, 'src/plugin.tsx') },
    },
  })
}

export function defineHostConfig(configUrl) {
  const root = configDirectory(configUrl)

  return defineConfig(({ command }) => {
    const tools = discoverTools(process.env.VITE_PLAYGROUND_TOOL)
    const proxy = Object.fromEntries(
      tools.map(({ base, port }) => [base, `http://localhost:${port}`]),
    )

    // 每次输出注册表时重读清单，开发中修改名称或页面后，刷新即可拿到新数据。
    const payload = () => JSON.stringify(registry(discoverTools(process.env.VITE_PLAYGROUND_TOOL)))

    return {
      root,
      cacheDir: playgroundCache,
      resolve: { alias: { '@': resolve(root, 'src') } },
      plugins: [
        federation({
          name: 'toolbox',
          shared,
          shareStrategy: 'loaded-first',
          dts: false,
          dev: { disableDynamicRemoteTypeHints: true },
        }),
        react(),
        tailwind(),
        {
          name: 'tool-registry',
          configureServer(server) {
            const sources = tools.map(({ directory }) => resolve(directory, 'src') + '/')
            const manifests = tools.map(({ directory }) => resolve(directory, 'tool.json'))

            // 插件运行在各自的开发服务中，宿主也要监听它们的变化，才能通知浏览器刷新。
            server.watcher.add([...sources, ...manifests])
            server.watcher.on('all', (event, file) => {
              if (
                ['add', 'change', 'unlink'].includes(event) &&
                (sources.some(prefix => file.startsWith(prefix)) || manifests.includes(file))
              ) {
                server.ws.send({ type: 'full-reload' })
              }
            })

            server.middlewares.use('/registry.json', (_request, response) => {
              response.setHeader('Content-Type', 'application/json; charset=utf-8')
              response.setHeader('Cache-Control', 'no-store')
              response.end(payload())
            })
          },

          generateBundle() {
            this.emitFile({ type: 'asset', fileName: 'registry.json', source: payload() })
          },
        },
      ],
      server: { host: 'localhost', strictPort: true, ...(command === 'serve' && { proxy }) },
      build: { target: 'esnext' },
    }
  })
}
