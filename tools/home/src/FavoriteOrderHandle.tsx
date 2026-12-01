import { useEffect, useRef, type KeyboardEvent } from 'react'
import { ArrowDown, ArrowUp, GripVertical } from 'lucide-react'
import { useDrag, type HostAPI, type ToolManifest } from '@sloppy/tools-dev-sdk'
import { useI18n } from './lang'

export type SortPreview = { source: string; target?: string }

interface Props {
  tool: ToolManifest
  host: HostAPI
  visible: ToolManifest[]
  onPreview(value: SortPreview | null): void
}

function dropTarget(x: number, y: number) {
  return document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-sort-id]')?.dataset.sortId
}

export function FavoriteOrderHandle({ tool, host, visible, onPreview }: Props) {
  const { t, locale } = useI18n()
  const point = useRef<{ x: number; y: number } | null>(null)
  const handle = useRef<HTMLButtonElement>(null)
  const label = t('reorder', { name: tool.name[locale] })
  const index = visible.findIndex(item => item.id === tool.id)

  function reset() {
    point.current = null
    onPreview(null)
  }

  const { bind, dragging } = useDrag<HTMLButtonElement>({
    onMove({ clientX, clientY }) {
      point.current = { x: clientX, y: clientY }
      onPreview({ source: tool.id, target: dropTarget(clientX, clientY) })
    },
    onRelease({ clientX, clientY }) {
      const target = dropTarget(clientX, clientY)
      reset()
      if (target && target !== tool.id) host.moveFavorite(tool.id, target)
    },
    onCancel: reset,
  })

  // 把手捕获指针后，靠近列表边缘时继续滚动，让屏外的卡片也能接收放置。
  useEffect(() => {
    if (!dragging) return
    let scroller = handle.current?.parentElement
    while (scroller && !/auto|scroll/.test(getComputedStyle(scroller).overflowY)) {
      scroller = scroller.parentElement
    }
    if (!scroller) return
    const box = scroller
    let frame = 0
    function tick() {
      const cursor = point.current
      if (cursor) {
        const rect = box.getBoundingClientRect()
        const band = Math.min(48, rect.height / 4)
        if (cursor.x >= rect.left && cursor.x <= rect.right && cursor.y >= rect.top && cursor.y <= rect.bottom) {
          const down = Math.max(0, band - (rect.bottom - cursor.y))
          const up = Math.max(0, band - (cursor.y - rect.top))
          if (down || up) {
            const before = box.scrollTop
            box.scrollTop += Math.ceil(down / 4) - Math.ceil(up / 4)
            if (before !== box.scrollTop) onPreview({ source: tool.id, target: dropTarget(cursor.x, cursor.y) })
          }
        }
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [dragging, tool.id, onPreview])

  function move(offset: number) {
    const target = visible[index + offset]
    if (!target) return
    host.moveFavorite(tool.id, target.id)
    // React 移动已聚焦的 DOM 节点时，浏览器可能将焦点交回 body。
    requestAnimationFrame(() => {
      if (document.activeElement === document.body) handle.current?.focus()
    })
  }

  function keyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const offset = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[event.key]
    if (offset === undefined) return
    event.preventDefault()
    move(offset)
  }

  return (
    <button ref={handle} {...bind} type="button" className="st-order-handle"
      aria-label={label} title={label} aria-haspopup="menu"
      aria-description={t('orderPosition', { index: index + 1, count: visible.length })}
      aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight"
      onKeyDown={keyDown}
      onClick={async event => {
        event.currentTarget.focus({ preventScroll: true })
        const action = await host.ui.contextMenu.open({
          anchor: event.currentTarget, label,
          items: [
            { id: 'earlier', label: t('moveEarlier'), icon: ArrowUp, disabled: index <= 0 },
            { id: 'later', label: t('moveLater'), icon: ArrowDown, disabled: index >= visible.length - 1 },
          ],
        })
        if (action === 'earlier') move(-1)
        if (action === 'later') move(1)
      }}>
      <GripVertical aria-hidden="true" size={18} />
    </button>
  )
}
