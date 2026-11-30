import { loadRemote, registerRemotes } from '@module-federation/runtime'
import {
  API_VERSION,
  supportsToolApi,
  type Localized,
  type ToolManifest,
  type ToolPlugin,
} from '@sloppy/tools-dev-sdk'
import { supportedLocales } from './lang'

/** 注册清单中的工具，包含 Module Federation 加载模块所需的名称和入口地址。 */
export interface RemoteTool extends ToolManifest {
  apiVersion: number
  remoteName: string
  entry: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isLocalized(value: unknown): value is Localized {
  return isRecord(value) && supportedLocales.every(locale => typeof value[locale] === 'string')
}

function isRemoteTool(value: unknown): value is RemoteTool {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.version === 'string' &&
    typeof value.apiVersion === 'number' &&
    Number.isSafeInteger(value.apiVersion) &&
    value.apiVersion > 0 &&
    typeof value.remoteName === 'string' &&
    typeof value.entry === 'string' &&
    typeof value.icon === 'string' &&
    isLocalized(value.name) &&
    isLocalized(value.description) &&
    (value.keywords === undefined ||
      (Array.isArray(value.keywords) && value.keywords.every(term => typeof term === 'string'))) &&
    Array.isArray(value.category) &&
    value.category.every(
      group => isRecord(group) && typeof group.id === 'string' && isLocalized(group.name),
    ) &&
    (value.pages === undefined ||
      (Array.isArray(value.pages) &&
        value.pages.every(
          page => isRecord(page) && typeof page.path === 'string' && isLocalized(page.name),
        )))
  )
}

/**
 * 读取工具注册清单，跳过字段不完整或格式错误的条目。
 * 请求失败或缺少 tools 数组时向调用方抛错，由宿主提供重试入口。
 */
export async function readRegistry(signal?: AbortSignal): Promise<RemoteTool[]> {
  const response = await fetch('/registry.json', { cache: 'no-cache', signal })
  if (!response.ok) throw new Error('Registry unavailable')

  const data: unknown = await response.json()
  if (!isRecord(data) || !Array.isArray(data.tools)) throw new Error('Invalid registry')

  return data.tools
    .map((entry: unknown) => isRecord(entry) ? { apiVersion: API_VERSION, ...entry } : entry)
    .filter(isRemoteTool)
}

const pending = new Map<string, Promise<ToolPlugin>>()

/**
 * 按远程名称和入口 URL 复用插件的加载请求及结果。
 * 加载失败时清除对应缓存，用户重试后可重新请求同一入口。
 */
export function importPlugin(tool: RemoteTool): Promise<ToolPlugin> {
  if (!supportsToolApi(tool.apiVersion)) throw new Error('incompatible')

  const entry = new URL(tool.entry, window.location.href).href
  const key = tool.remoteName + '@' + entry
  const cached = pending.get(key)
  if (cached) return cached

  registerRemotes([{ name: tool.remoteName, entry, type: 'module' }], { force: true })
  const request = loadRemote<{ default: ToolPlugin }>(tool.remoteName + '/plugin')
    .then(module => {
      if (!module?.default || (!Array.isArray(module.default.routes) && !module.default.pages)) {
        throw new Error('Invalid tool module')
      }

      return module.default
    })
    .catch(error => {
      pending.delete(key)
      throw error
    })

  pending.set(key, request)
  return request
}
