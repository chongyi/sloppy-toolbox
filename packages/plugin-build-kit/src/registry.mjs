import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const workspace = fileURLToPath(new URL('../../../', import.meta.url))
export const hostDirectory = join(workspace, 'apps/main-app')

/** 从清单推导联邦模块名和带版本的资源路径，供 Vite 构建和注册表生成共用。 */
export function readTool(directory) {
  const manifest = JSON.parse(readFileSync(join(directory, 'tool.json'), 'utf8'))
  const { id, version, apiVersion = 1 } = manifest

  if (
    !/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(id) ||
    !/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(version)
  ) {
    throw new Error(`Invalid tool id or version in ${directory}/tool.json`)
  }
  if (apiVersion !== 1) {
    throw new Error(`Unsupported apiVersion in ${directory}/tool.json (expected 1)`)
  }

  const remoteName = `tool_${id.replaceAll('-', '_')}`
  const base = `/plugins/${id}/${version}/`
  return { manifest: { ...manifest, apiVersion }, directory, remoteName, base }
}

/** 默认发现正式工具；传入工具 ID 时，只加载 playground 指定的包（可包含示例工具）。 */
export function discoverTools(playgroundId) {
  const directory = join(workspace, 'tools')
  const packages = readdirSync(directory, { withFileTypes: true })
    .filter(
      item =>
        item.isDirectory() &&
        (playgroundId ? item.name === playgroundId : item.name !== 'example-tool'),
    )
    .map(item => {
      const tool = readTool(join(directory, item.name))
      if (tool.manifest.id !== item.name) {
        throw new Error(`Tool id must match its directory: ${item.name}`)
      }
      return tool
    })
    .sort((a, b) => a.manifest.id.localeCompare(b.manifest.id))

  if (playgroundId && !packages.length) throw new Error(`Unknown playground tool: ${playgroundId}`)

  // 启动脚本和宿主代理分别发现工具，按 ID 排序可让两端分配到相同的开发端口。
  return packages.map((tool, index) => ({ ...tool, port: (playgroundId ? 5271 : 5174) + index }))
}

/** 生成浏览器读取的注册表，入口指向对应版本目录中的联邦模块。 */
export function registry(tools) {
  return {
    tools: tools.map(({ manifest, base, remoteName }) => ({
      ...manifest,
      remoteName,
      entry: base + 'remoteEntry.js',
    })),
  }
}

export function configDirectory(url) {
  return dirname(fileURLToPath(url))
}
