import { useSyncExternalStore, type ComponentType } from 'react'

/** 宿主支持的插件协议主版本。工具清单的 `apiVersion` 必须与此值相同。 */
export const API_VERSION = 1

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
  apiVersion: number
  name: Localized
  description: Localized
  keywords?: string[]
  icon: string
  /** 侧栏中的分类路径，按根节点到叶节点排列。 */
  category: Category[]
  /** 页面路径相对于工具入口，空字符串表示默认页。 */
  pages: { path: string; name: Localized }[]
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
  /** 读取当前快照。状态未变化时应返回同一对象，供 React 比较。 */
  getSnapshot(): HostState
  /** 状态更新时通知监听器，并返回取消本次订阅的函数。 */
  subscribe(listener: () => void): () => void
  navigate(path: string): void
  setLocale(locale: Locale): void
  toggleFavorite(id: string): void
  /** 加载首页目录。调用方可通过 signal 在页面卸载时取消请求。 */
  loadCatalog(signal?: AbortSignal): Promise<Catalog>
}

/** 宿主渲染工具页面时传入的属性。 */
export interface ToolPageProps {
  host: HostAPI
}

/** 工具模块的默认导出，提供页面组件和可选的激活钩子。 */
export interface ToolPlugin {
  /** 键对应清单中的页面相对路径，默认页使用空字符串。 */
  pages: Record<string, ComponentType<ToolPageProps>>
  /**
   * 宿主加载当前工具后、渲染其页面前调用。
   * 可返回清理函数，在本次激活结束时释放插件级订阅等资源。
   */
  activate?(host: HostAPI): void | (() => void)
}

/** 为插件定义提供类型检查，并原样返回传入对象供工具默认导出。 */
export function defineTool(plugin: ToolPlugin): ToolPlugin {
  return plugin
}

/** 订阅宿主快照，让 React 页面随语言、工具列表或偏好变更重新渲染。 */
export function useHost(host: HostAPI): HostState {
  return useSyncExternalStore(host.subscribe, host.getSnapshot)
}

/**
 * 生成可交给宿主导航或链接使用的站内路径。`home` 始终指向根路径。
 * @param page 清单中的相对页面路径，省略时指向工具默认页。
 */
export function toolPath(id: string, page = ''): string {
  return id === 'home' ? '/' : '/tools/' + id + (page ? '/' + page : '')
}
