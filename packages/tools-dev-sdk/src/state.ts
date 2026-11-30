import { useMemo, useSyncExternalStore, type Dispatch, type SetStateAction } from 'react'
import { useToolHost } from './context'

type Initial<T> = T | (() => T)

/** 一片工具状态的读写和订阅接口，可在 React 组件以外使用。 */
export interface ToolStateCell<T> {
  getSnapshot(): T
  set: Dispatch<SetStateAction<T>>
  subscribe(listener: () => void): () => void
}

/** 宿主按清单 ID 分配的会话内存。同一工具可注册多个切片，也可用一个切片保存完整状态。 */
export interface ToolStateScope {
  /** 切片在第一次读取时初始化。同一 key 的所有调用方应使用相同的值类型和默认值。 */
  slice<T>(key: string, initial: Initial<T>): ToolStateCell<T>
  /** 清除指定切片，省略 key 时清除当前工具的全部切片。后续读取会重新求初始值。 */
  clear(key?: string): void
}

function createScope(): ToolStateScope {
  const values = new Map<string, unknown>()
  const listeners = new Map<string, Set<() => void>>()

  function notify(key: string) {
    const group = listeners.get(key)
    if (!group) return
    for (const listener of [...group]) listener()
  }

  return {
    slice<T>(key: string, initial: Initial<T>): ToolStateCell<T> {
      function getSnapshot(): T {
        if (!values.has(key)) {
          values.set(key, typeof initial === 'function' ? (initial as () => T)() : initial)
        }
        return values.get(key) as T
      }

      return {
        getSnapshot,
        set(update) {
          const previous = getSnapshot()
          const next = typeof update === 'function' ? (update as (value: T) => T)(previous) : update
          if (Object.is(previous, next)) return
          values.set(key, next)
          notify(key)
        },
        subscribe(listener) {
          const group = listeners.get(key) ?? new Set<() => void>()
          listeners.set(key, group)
          const entry = () => listener()
          group.add(entry)
          return () => {
            group.delete(entry)
            if (!group.size && listeners.get(key) === group) listeners.delete(key)
          }
        },
      }
    },
    clear(key) {
      if (key !== undefined) {
        if (values.delete(key)) notify(key)
        return
      }
      const keys = [...values.keys()]
      values.clear()
      keys.forEach(notify)
    },
  }
}

/** 每次创建宿主时调用一次；路由切换复用同一个 registry，完整页面刷新会开始新会话。 */
export function createToolStateRegistry() {
  const scopes = new Map<string, ToolStateScope>()
  return {
    forTool(id: string): ToolStateScope {
      let scope = scopes.get(id)
      if (!scope) {
        scope = createScope()
        scopes.set(id, scope)
      }
      return scope
    },
  }
}

/**
 * 将一个命名切片交给宿主管理。用法与 useState 相同，卸载后重新打开工具可恢复该值。
 * 初始值工厂应为纯函数。更新对象或数组时应传入新的值，以便其他订阅组件收到变更。
 */
export function useToolState<T>(key: string, initial: Initial<T>): [T, Dispatch<SetStateAction<T>>] {
  const { state } = useToolHost()
  // 初始值属于本次切片绑定；普通重新渲染（包括内联初始化函数）应复用订阅与 setter。
  const cell = useMemo(() => state.slice(key, initial), [state, key])
  return [useSyncExternalStore(cell.subscribe, cell.getSnapshot), cell.set]
}
