import { createStore } from 'zustand/vanilla'
import {
  createToolStateRegistry, type Catalog, type HostAPI, type HostState,
  type HostUI, type Locale, type ToolHostAPI, type ToolManifest,
} from '@sloppy/tools-dev-sdk'
import { defaultLocale, isLocale } from './lang'

const preferenceKey = 'sloppy-toolbox.preferences.v1'
const sessions = new WeakMap<HostAPI, ReturnType<typeof createToolStateRegistry>>()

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
  const host: HostAPI = {
    ui,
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
  sessions.set(host, createToolStateRegistry())
  return host
}

/** 工具只接收自己的状态空间。注册表的所有者是本次宿主实例。 */
export function scopeHost(host: HostAPI, tool: ToolManifest, ui: HostUI): ToolHostAPI {
  const scopes = sessions.get(host)
  if (!scopes) throw new Error('Unknown toolbox host.')
  return { ...host, ui, tool, state: scopes.forTool(tool.id) }
}
