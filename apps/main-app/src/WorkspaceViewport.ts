import type { HostViewport, ToolViewport } from '@sloppy/tools-dev-sdk'

type ContentRect = ToolViewport['contentRect']

const emptyRect: ContentRect = { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }

function visibleRect(rect: DOMRect, visual: VisualViewport | null): ContentRect {
  const x = visual?.offsetLeft ?? 0
  const y = visual?.offsetTop ?? 0
  const xEnd = x + (visual?.width ?? window.innerWidth)
  const yEnd = y + (visual?.height ?? window.innerHeight)
  const left = Math.min(xEnd, Math.max(x, rect.left))
  const top = Math.min(yEnd, Math.max(y, rect.top))
  const right = Math.max(left, Math.min(xEnd, rect.right))
  const bottom = Math.max(top, Math.min(yEnd, rect.bottom))
  return { left, top, right, bottom, width: right - left, height: bottom - top }
}

/** 布局视口决定导航方式；可见内容区域还要扣除窗体控件与屏幕键盘。 */
export class WorkspaceViewport implements HostViewport {
  private listeners = new Set<() => void>()
  private touch = window.matchMedia('(any-pointer: coarse)')
  private hover = window.matchMedia('(any-hover: hover)')
  private snapshot = this.read(null)

  private read(element: HTMLElement | null): ToolViewport {
    const width = window.innerWidth
    const height = window.innerHeight
    return {
      width,
      height,
      navigationMode: width < 768 || (width <= 1024 && height <= 500) ? 'tabbar' : 'sidebar',
      touch: this.touch.matches || navigator.maxTouchPoints > 0,
      hover: this.hover.matches,
      contentRect: element ? visibleRect(element.getBoundingClientRect(), window.visualViewport) : emptyRect,
    }
  }

  getSnapshot = () => this.snapshot
  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  observe(element: HTMLElement) {
    const update = () => {
      const next = this.read(element)
      const prev = this.snapshot
      const a = prev.contentRect
      const b = next.contentRect
      if (next.width === prev.width && next.height === prev.height && next.touch === prev.touch &&
          next.hover === prev.hover && a.left === b.left && a.top === b.top &&
          a.right === b.right && a.bottom === b.bottom) return
      this.snapshot = next
      this.listeners.forEach(listener => listener())
    }
    const observer = new ResizeObserver(update)
    observer.observe(element)
    const visual = window.visualViewport
    window.addEventListener('resize', update)
    visual?.addEventListener('scroll', update)
    visual?.addEventListener('resize', update)
    this.touch.addEventListener('change', update)
    this.hover.addEventListener('change', update)
    update()
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', update)
      visual?.removeEventListener('scroll', update)
      visual?.removeEventListener('resize', update)
      this.touch.removeEventListener('change', update)
      this.hover.removeEventListener('change', update)
    }
  }
}
