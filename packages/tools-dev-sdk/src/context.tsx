import { createContext, useContext, useSyncExternalStore, type ReactNode } from 'react'
import type { HostUI, Locale, ToolHostAPI } from './index'

const ToolContext = createContext<ToolHostAPI | null>(null)
const FeedbackContext = createContext<HostUI | null>(null)

export function HostUIProvider({ ui, children }: { ui: HostUI; children: ReactNode }) {
  return <FeedbackContext.Provider value={ui}>{children}</FeedbackContext.Provider>
}

/** 宿主与 playground 在工具入口提供上下文，工具作者通常无需手动挂载。 */
export function ToolProvider({ host, children }: { host: ToolHostAPI; children: ReactNode }) {
  return <ToolContext.Provider value={host}>
    <HostUIProvider ui={host.ui}>{children}</HostUIProvider>
  </ToolContext.Provider>
}

export function useToolHost(): ToolHostAPI {
  const host = useContext(ToolContext)
  if (!host) throw new Error('Tool hooks must be used within a ToolProvider.')
  return host
}

/** 当前激活实例的宿主反馈服务，工具退出时会结算未完成的弹窗。 */
export function useHostUI() {
  const ui = useContext(FeedbackContext)
  if (!ui) throw new Error('Host UI hooks must be used within a HostUIProvider.')
  return ui
}

/** 只订阅语言，收藏或最近使用记录变化不会触发该 hook 更新。 */
export function useToolLocale(): Locale {
  const host = useToolHost()
  return useSyncExternalStore(host.subscribe, () => host.getSnapshot().locale)
}
