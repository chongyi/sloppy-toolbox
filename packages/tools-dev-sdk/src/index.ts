import { useSyncExternalStore, type ComponentType } from 'react'
import type { ToolRoute } from './router'
import type { ToolStateScope } from './state'
import type { HostUI } from './feedback'
import type { HostViewport, WindowHeaderOptions } from './window'

export { HostUIProvider, ToolProvider, useHostUI, useToolHost, useToolLocale } from './context'
export type * from './feedback'
export * from './window'
export * from './gestures'
export { createToolI18n } from './i18n'
export {
  Link, NavLink, Outlet, ToolRouter,
  useLocation, useNavigate, useParams, useSearchParams,
  type ToolRoute,
} from './router'
export { createToolStateRegistry, useToolState, type ToolStateScope, type ToolStateCell } from './state'

/** 内部开发使用的工具协议，覆盖路由、状态和宿主反馈服务。 */
export const API_VERSION = 1

export function supportsToolApi(version: number = API_VERSION): boolean {
  return version === API_VERSION
}

export type Locale = 'zh-CN' | 'en'

/** 按宿主语言索引的文案。清单必须同时提供中文和英文。 */
export type Localized = Record<Locale, string>

/** 分类节点。宿主按同级节点的 ID 构建导航树，并按当前语言显示名称。 */
export interface Category {
  id: string
  name: Localized
}

/** 工具在 `tool.json` 中声明的元数据，宿主据此展示导航并匹配页面。 */
export interface ToolManifest {
  id: string
  /** 工具自身的发布版本，用于定位该版本的插件资源。 */
  version: string
  /** 省略时使用 v1。 */
  apiVersion?: number
  name: Localized
  description: Localized
  keywords?: string[]
  icon: string
  /** 侧栏中的分类路径，按根节点到叶节点排列。 */
  category: Category[]
  /** 可选的面包屑文案。页面路径相对于工具入口，空字符串表示默认页。 */
  pages?: { path: string; name: Localized }[]
}

/** 首页目录中的分组，成员通过工具清单的 ID 关联。 */
export interface CatalogGroup extends Category {
  tools: string[]
}

/** 首页的工具展示顺序、筛选维度与精选专题，由宿主从目录配置中读取。 */
export interface Catalog {
  order: string[]
  dimensions: (Category & { options: CatalogGroup[] })[]
  topics: (CatalogGroup & { description: Localized })[]
}

/** 插件可订阅的宿主快照。收藏和最近使用记录保存工具 ID。 */
export interface HostState {
  locale: Locale
  favorites: string[]
  /** 最近打开的工具排在最前，主页不计入记录。 */
  recent: string[]
  tools: ToolManifest[]
}

/** 宿主传给插件的能力，用于读取共享状态、修改偏好和导航。 */
export interface HostAPI {
  readonly ui: HostUI
  readonly viewport: HostViewport
  /** 读取当前快照。状态未变化时应返回同一对象，供 React 比较。 */
  getSnapshot(): HostState
  /** 状态更新时通知监听器，并返回取消本次订阅的函数。 */
  subscribe(listener: () => void): () => void
  navigate(path: string, options?: { replace?: boolean; state?: unknown }): void
  setLocale(locale: Locale): void
  toggleFavorite(id: string): void
  /** 把已标星的工具移动到目标工具原先的位置。 */
  moveFavorite(id: string, targetId: string): void
  /** 加载首页目录。调用方可通过 signal 在页面卸载时取消请求。 */
  loadCatalog(signal?: AbortSignal): Promise<Catalog>
}

/** 活动工具可访问的元数据与独立的会话状态空间。 */
export interface ToolHostAPI extends HostAPI {
  readonly tool: ToolManifest
  readonly state: ToolStateScope
  readonly windowHeader: { set(options: WindowHeaderOptions): () => void }
}

/** 页面可通过属性获取宿主，也可直接调用 useToolHost()。 */
export interface ToolPageProps {
  host: ToolHostAPI
}

/** 工具模块的默认导出，提供页面组件和可选的激活钩子。 */
export type ToolPlugin = (
  | { routes: ToolRoute[]; pages?: never }
  | { pages: Record<string, ComponentType<ToolPageProps>>; routes?: never }
) & {
  /**
   * 宿主加载当前工具后、渲染其页面前调用。
   * 可返回清理函数，在本次激活结束时释放插件级订阅等资源。
   */
  activate?(host: ToolHostAPI): void | (() => void)
}

/** 单页可直接传组件，多页工具可以使用路由树或路径到组件的映射。 */
export function defineTool(definition: ToolPlugin | ComponentType<ToolPageProps>): ToolPlugin {
  if ('pages' in definition || 'routes' in definition) return definition
  return { routes: [{ index: true, Component: definition }] }
}

/** 订阅宿主快照，让 React 页面随语言、工具列表或偏好变更重新渲染。 */
export function useHost(host: HostAPI): HostState {
  return useSyncExternalStore(host.subscribe, host.getSnapshot)
}

/**
 * 生成跨工具链接。主页插件挂在站点根目录，其他工具挂在 /tools/<id>。
 * @param page 工具内的页面路径，省略时指向该工具首页。
 */
export function toolPath(id: string, page = ''): string {
  const mount = id === 'home' ? '' : '/tools/' + id
  const path = page.replace(/^\/+/, '')
  if (!path) return mount || '/'
  if (path.startsWith('?') || path.startsWith('#')) return (mount || '/') + path
  return mount + '/' + path
}
