import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, resolve, sep } from 'node:path'
import { parseArgs } from 'node:util'
import { workspace } from '../packages/plugin-build-kit/src/registry.mjs'

const { values } = parseArgs({
  options: {
    host: { type: 'string', default: 'localhost' },
    port: { type: 'string', default: '4173' },
    dir: { type: 'string', default: join(workspace, 'dist') },
  },
})

const root = resolve(values.dir)
await stat(join(root, 'index.html'))

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
}

createServer(async (request, response) => {
  if (!['GET', 'HEAD'].includes(request.method)) {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end()
    return
  }

  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname)
    let file = resolve(root, '.' + pathname)
    if (file !== root && !file.startsWith(root + sep)) {
      response.writeHead(404).end()
      return
    }

    const exists = await stat(file).catch(() => undefined)
    if (!exists?.isFile()) {
      // 工具深链交给宿主路由，缺失的脚本、样式等静态资源应返回 404。
      const assetRoute = /^\/(?:assets|plugins)(?:\/|$)/.test(pathname)
      const htmlRequest = request.headers.accept?.includes('text/html')
      const rootFile = !pathname.slice(1).includes('/') && Boolean(extname(pathname))
      const pageRoute = !assetRoute && (
        pathname === '/' || (htmlRequest && !rootFile) || /^\/tools(?:\/[^/.]+)*\/?$/.test(pathname)
      )
      if (!pageRoute) {
        response.writeHead(404).end()
        return
      }
      file = join(root, 'index.html')
    }

    response.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' })
    if (request.method === 'HEAD') {
      response.end()
    } else {
      createReadStream(file)
        .on('error', () => response.destroy())
        .pipe(response)
    }
  } catch {
    response.writeHead(400).end()
  }
}).listen(Number(values.port), values.host, function () {
  console.log(`Serving ${root} at http://${values.host}:${this.address().port}/`)
})
