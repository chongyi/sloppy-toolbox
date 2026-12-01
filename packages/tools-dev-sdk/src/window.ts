import { useLayoutEffect, useRef, useSyncExternalStore } from 'react'
import { useToolHost } from './context'

export interface ToolViewport {
  /** 布局视口的 CSS 像素尺寸，决定宿主导航模式。 */
  width: number
  height: number
  /** 客户区坐标，与 getBoundingClientRect 和 PointerEvent.clientY 使用同一坐标系。 */
  contentRect: { left: number; top: number; right: number; bottom: number; width: number; height: number }
  navigationMode: 'sidebar' | 'tabbar'
  touch: boolean
  hover: boolean
}

export interface HostViewport {
  getSnapshot(): ToolViewport
  subscribe(listener: () => void): () => void
}

export interface WindowHeaderAction {
  id: string
  label: string
  disabled?: boolean
  onSelect(): void
}

export interface WindowHeaderOptions {
  title?: string
  actions?: readonly WindowHeaderAction[]
}

/** 订阅宿主提供的视口；各工具共用宿主对窗体内容区域的测量。 */
export function useToolViewport(): ToolViewport {
  const { viewport } = useToolHost()
  return useSyncExternalStore(viewport.subscribe, viewport.getSnapshot)
}

/** 声明当前页面的窗体标题和操作。页面可以直接传入使用最新状态的回调。 */
export function useWindowHeader(options: WindowHeaderOptions): void {
  const { windowHeader } = useToolHost()
  const latest = useRef(options)
  useLayoutEffect(() => { latest.current = options }, [options])

  // 插件通常内联声明操作。仅显示内容改变时才重新登记，点击时使用最新回调。
  const actionKey = JSON.stringify(options.actions?.map(({ id, label, disabled }) => [id, label, !!disabled]) ?? [])
  const title = options.title
  useLayoutEffect(() => windowHeader.set({
    title,
    actions: latest.current.actions?.map(({ id, label, disabled }) => ({
      id, label, disabled,
      onSelect: () => latest.current.actions?.find(action => action.id === id)?.onSelect(),
    })),
  }), [windowHeader, title, actionKey])
}
