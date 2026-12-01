import type { WindowHeaderOptions } from '@sloppy/tools-dev-sdk'

function sameHeader(previous: WindowHeaderOptions, next: WindowHeaderOptions) {
  const before = previous.actions ?? []
  const after = next.actions ?? []
  return previous.title === next.title && before.length === after.length && before.every((action, index) => {
    const other = after[index]
    return action.id === other.id && action.label === other.label &&
      !!action.disabled === !!other.disabled && action.onSelect === other.onSelect
  })
}

/** 注册归属于当前页面，避免已卸载工具的异步回调覆盖新页面的窗体。 */
export class WindowHeaders {
  private listeners = new Set<() => void>()
  private current?: { owner: symbol; options: WindowHeaderOptions }

  getSnapshot = () => this.current?.options
  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  private clear() {
    this.current = undefined
    this.listeners.forEach(listener => listener())
  }

  createScope() {
    const owner = Symbol()
    let active = true
    return {
      mount() { active = true },
      dispose: () => {
        active = false
        if (this.current?.owner === owner) this.clear()
      },
      api: {
        set: (options: WindowHeaderOptions) => {
          if (!active) return () => {}
          const previous = this.current?.options
          const snapshot = previous && sameHeader(previous, options) ? previous : options
          const registration = { owner, options: snapshot }
          this.current = registration
          if (snapshot !== previous) this.listeners.forEach(listener => listener())
          return () => {
            if (this.current === registration) this.clear()
          }
        },
      },
    }
  }
}
