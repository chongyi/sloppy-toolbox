import { createStore } from 'zustand/vanilla'
import {
  createToolStateRegistry, type Catalog, type HostAPI, type HostState,
  type HostUI, type Locale, type ToolHostAPI, type ToolManifest,
} from '@sloppy/tools-dev-sdk'
import { defaultLocale, isLocale } from './lang'
import { WorkspaceViewport } from './WorkspaceViewport'
import { WindowHeaders } from './WindowHeaders'

const preferenceKey = 'sloppy-toolbox.preferences.v1'
interface HostSession {
  state: ReturnType<typeof createToolStateRegistry>
  viewport: WorkspaceViewport
  headers: WindowHeaders
}
const sessions = new WeakMap<HostAPI, HostSession>()

export function hostSession(host: HostAPI) {
  const session = sessions.get(host)
  if (!session) throw new Error('Unknown toolbox host.')
  return session
}

type Preferences = Pick<HostState, 'locale' | 'favorites' | 'recent'>

function ids(value: unknown): string[] {
  return Array.isArray(value)
    ? [...new Set(value.filter((id): id is string => typeof id === 'string'))]
    : []
}

function readPreferences(): Preferences {
  try {
    const saved = JSON.parse(localStorage.getItem(preferenceKey) ?? '{}')

    return {
      locale: isLocale(saved.locale) ? saved.locale : defaultLocale,
      favorites: ids(saved.favorites),
      recent: ids(saved.recent),
    }
  } catch {
    return { locale: defaultLocale, favorites: [], recent: [] }
  }
}

/** 宿主与插件共享的状态。启动时恢复用户偏好，工具列表由注册清单填充。 */
export const store = createStore<HostState>(() => ({ ...readPreferences(), tools: [] }))

store.subscribe(({ locale, favorites, recent }, previous) => {
  if (
    locale === previous.locale &&
    favorites === previous.favorites &&
    recent === previous.recent
  ) {
    return
  }

  try {
    localStorage.setItem(preferenceKey, JSON.stringify({ locale, favorites, recent }))
  } catch {
    // 浏览器存储不可用时，本次会话仍可从 store 读取最新偏好。
  }
})

/** 将已打开的工具移到最近使用列表首位，跳过主页。 */
export function markOpened(id: string) {
  if (id !== 'home' && store.getState().recent[0] !== id) {
    store.setState(({ recent }) => ({ recent: [id, ...recent.filter(item => item !== id)] }))
  }
}

/** 将共享状态和当前路由的导航函数封装为插件使用的宿主接口。 */
export function createHost(navigate: HostAPI['navigate'], ui: HostUI): HostAPI {
  const viewport = new WorkspaceViewport()
  const host: HostAPI = {
    ui,
    viewport: { getSnapshot: viewport.getSnapshot, subscribe: viewport.subscribe },
    getSnapshot: store.getState,
    subscribe: store.subscribe,
    navigate,
    setLocale: (locale: Locale) => store.setState({ locale }),
    toggleFavorite: id =>
      store.setState(({ favorites }) => ({
        favorites: favorites.includes(id)
          ? favorites.filter(item => item !== id)
          : [...favorites, id],
      })),
    moveFavorite: (id, targetId) => {
      store.setState(state => {
        const { favorites } = state
        const from = favorites.indexOf(id)
        const to = favorites.indexOf(targetId)
        if (from < 0 || to < 0 || from === to || id === 'home' || targetId === 'home') return state
        const ordered = [...favorites]
        ordered.splice(from, 1)
        ordered.splice(to, 0, id)
        return { favorites: ordered }
      })
    },

    async loadCatalog(signal) {
      const response = await fetch('/catalog.json', { cache: 'no-cache', signal })
      if (!response.ok) throw new Error('Catalog unavailable')

      const catalog: Catalog = await response.json()
      if (![catalog.order, catalog.dimensions, catalog.topics].every(Array.isArray)) {
        throw new Error('Invalid catalog')
      }

      return catalog
    },
  }
  sessions.set(host, { state: createToolStateRegistry(), viewport, headers: new WindowHeaders() })
  return host
}

/** 工具只接收自己的状态空间。注册表的所有者是本次宿主实例。 */
export function scopeHost(host: HostAPI, tool: ToolManifest, ui: HostUI, windowHeader: ToolHostAPI['windowHeader']): ToolHostAPI {
  return { ...host, ui, tool, windowHeader, state: hostSession(host).state.forTool(tool.id) }
}
