import { createContext, useContext, useSyncExternalStore, type ReactNode } from 'react'
import type { Locale, ToolHostAPI } from './index'

const ToolContext = createContext<ToolHostAPI | null>(null)

/** 宿主与 playground 在工具入口提供上下文，工具作者通常无需手动挂载。 */
export function ToolProvider({ host, children }: { host: ToolHostAPI; children: ReactNode }) {
  return <ToolContext.Provider value={host}>{children}</ToolContext.Provider>
}

export function useToolHost(): ToolHostAPI {
  const host = useContext(ToolContext)
  if (!host) throw new Error('Tool hooks must be used within a ToolProvider.')
  return host
}

/** 只订阅语言，收藏或最近使用记录变化不会触发该 hook 更新。 */
export function useToolLocale(): Locale {
  const host = useToolHost()
  return useSyncExternalStore(host.subscribe, () => host.getSnapshot().locale)
}
