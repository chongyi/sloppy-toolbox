import { useLayoutEffect, useRef, useState, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react'

export interface GesturePoint { x: number; y: number }

export interface DragInfo<T extends Element = HTMLElement> {
  currentTarget: T
  /** Original target at pointer-down. Coordinates are viewport CSS pixels. */
  target: EventTarget | null
  pointerId: number
  pointerType: string
  startX: number
  startY: number
  clientX: number
  clientY: number
  deltaX: number
  deltaY: number
}

export interface DragOptions<T extends Element = HTMLElement> {
  threshold?: number
  disabled?: boolean
  onStart?(info: DragInfo<T>): void
  onMove?(info: DragInfo<T>): void
  onRelease?(info: DragInfo<T>): void
  onCancel?(info: DragInfo<T>): void
}

function useLatest<T>(value: T) {
  const latest = useRef(value)
  useLayoutEffect(() => { latest.current = value }, [value])
  return latest
}

/** Spread bind on a handle with touch-action: none. Release commits, cancellation discards. */
export function useDrag<T extends Element = HTMLElement>(options: DragOptions<T>) {
  const latest = useLatest(options)
  const cancel = useRef<(() => void) | null>(null)
  const suppressClick = useRef(false)
  const [dragging, setDragging] = useState(false)
  useLayoutEffect(() => () => cancel.current?.(), [options.disabled])

  const bind = {
    onPointerDown(event: ReactPointerEvent<T>) {
      if (options.disabled || cancel.current || !event.isPrimary || event.button !== 0) return
      suppressClick.current = false
      const { currentTarget, target, pointerId, pointerType, clientX: startX, clientY: startY } = event
      const owner = currentTarget.ownerDocument.defaultView!
      // A sortable handle may be moved in the DOM while dragging. Capture on a stable ancestor.
      const captureTarget = currentTarget.ownerDocument.documentElement
      const controller = new AbortController()
      const listeners = { signal: controller.signal, capture: true }
      let started = false
      let info: DragInfo<T> = { currentTarget, target, pointerId, pointerType, startX, startY,
        clientX: startX, clientY: startY, deltaX: 0, deltaY: 0 }

      function update(point: PointerEvent) {
        const { clientX, clientY } = point
        info = { ...info, clientX, clientY, deltaX: clientX - startX, deltaY: clientY - startY }
      }
      function finish(cancelled: boolean, point?: PointerEvent) {
        if (point && point.pointerId !== pointerId) return
        controller.abort()
        cancel.current = null
        if (!started) return
        if (captureTarget.hasPointerCapture(pointerId)) captureTarget.releasePointerCapture(pointerId)
        setDragging(false)
        if (cancelled) latest.current.onCancel?.(info)
        else {
          if (point) update(point)
          latest.current.onRelease?.(info)
        }
      }

      cancel.current = () => finish(true)
      // Native HTML dragging (e.g. a link under a scrolling handle) cancels the pointer stream.
      owner.addEventListener('dragstart', nativeDrag => nativeDrag.preventDefault(), listeners)
      owner.addEventListener('pointermove', point => {
        if (point.pointerId !== pointerId) return
        update(point)
        if (!started) {
          if (Math.hypot(info.deltaX, info.deltaY) < (latest.current.threshold ?? 4)) return
          started = true
          suppressClick.current = true
          captureTarget.setPointerCapture(pointerId)
          setDragging(true)
          latest.current.onStart?.(info)
        }
        latest.current.onMove?.(info)
      }, listeners)
      owner.addEventListener('pointerup', point => finish(false, point), listeners)
      owner.addEventListener('pointercancel', point => finish(true, point), listeners)
      owner.addEventListener('lostpointercapture', point => {
        if (point.target === captureTarget) finish(true, point)
      }, listeners)
      owner.addEventListener('keydown', key => {
        if (key.key !== 'Escape') return
        if (started) {
          key.preventDefault()
          key.stopPropagation()
        }
        finish(true)
      }, listeners)
      owner.addEventListener('blur', cancel.current, { signal: controller.signal })
    },
    onClickCapture(event: ReactMouseEvent<T>) {
      if (event.detail && suppressClick.current) {
        event.preventDefault()
        event.stopPropagation()
      }
    },
  }
  return { bind, dragging }
}

export interface PanZoomChange {
  /** A point at from moves to to after scaling. Both are local CSS pixels. */
  from: GesturePoint
  to: GesturePoint
  /** Incremental distance ratio. Pure translations use 1. */
  scale: number
}

export interface PanZoomOptions {
  onTransform(change: PanZoomChange): void
  exclude?(target: Element): boolean
  threshold?: number
  disabled?: boolean
}

function measureContacts(contacts: Map<number, GesturePoint>) {
  const [first, second] = contacts.values()
  return second
    ? { center: { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 }, distance: Math.hypot(first.x - second.x, first.y - second.y) }
    : { center: first, distance: 0 }
}

/** Bind ref to a touch-action: none surface. Native taps and keyboard clicks remain available. */
export function usePanZoom<T extends HTMLElement = HTMLElement>(options: PanZoomOptions) {
  const [element, ref] = useState<T | null>(null)
  const [active, setActive] = useState(false)
  const latest = useLatest(options)

  useLayoutEffect(() => {
    if (!element || options.disabled) return
    const surface = element
    const owner = surface.ownerDocument.defaultView!
    const contacts = new Map<number, GesturePoint>()
    let previous: ReturnType<typeof measureContacts> | undefined
    let moving = false
    let suppressClick = false
    const point = (e: PointerEvent): GesturePoint => ({ x: e.clientX, y: e.clientY })
    const excluded = (target: EventTarget | null) => target instanceof Element && latest.current.exclude?.(target)

    function capture() {
      moving = true
      suppressClick = true
      setActive(true)
      for (const id of contacts.keys()) surface.setPointerCapture(id)
    }

    function down(event: PointerEvent) {
      if (!contacts.size) suppressClick = false
      if (event.button !== 0 || excluded(event.target)) return
      contacts.set(event.pointerId, point(event))
      previous = measureContacts(contacts)
      if (contacts.size >= 2) capture()
    }

    function move(event: PointerEvent) {
      if (!contacts.has(event.pointerId) || !previous) return
      contacts.set(event.pointerId, point(event))
      const next = measureContacts(contacts)
      if (!moving) {
        if (Math.hypot(next.center.x - previous.center.x, next.center.y - previous.center.y) < (latest.current.threshold ?? 4)) return
        capture()
      }
      const rect = surface.getBoundingClientRect()
      const local = (p: GesturePoint) => ({ x: p.x - rect.left, y: p.y - rect.top })
      latest.current.onTransform({ from: local(previous.center), to: local(next.center),
        scale: previous.distance && next.distance ? next.distance / previous.distance : 1 })
      previous = next
    }

    function finish(event: PointerEvent) {
      if (!contacts.delete(event.pointerId)) return
      if (surface.hasPointerCapture(event.pointerId)) surface.releasePointerCapture(event.pointerId)
      previous = contacts.size ? measureContacts(contacts) : undefined
      if (!contacts.size) {
        moving = false
        setActive(false)
      }
    }
    function lost(event: PointerEvent) {
      // A touch can first be implicitly captured by an SVG path or a nested button.
      if (event.target === surface) finish(event)
    }
    function cancel() {
      for (const id of contacts.keys()) if (surface.hasPointerCapture(id)) surface.releasePointerCapture(id)
      contacts.clear()
      previous = undefined
      moving = false
      setActive(false)
    }

    function click(event: MouseEvent) {
      if (event.detail && suppressClick && !excluded(event.target)) {
        event.preventDefault()
        event.stopPropagation()
      }
    }

    function contextMenu(event: MouseEvent) {
      if (excluded(event.target)) return
      if (moving) {
        event.preventDefault()
        event.stopPropagation()
      }
      if (contacts.size) {
        suppressClick = true
        cancel()
      }
    }

    function wheel(event: WheelEvent) {
      if (excluded(event.target)) return
      event.preventDefault()
      if (contacts.size) return
      const rect = surface.getBoundingClientRect()
      const from = { x: event.clientX - rect.left, y: event.clientY - rect.top }
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? rect.height : 1
      if (event.ctrlKey) {
        const scale = Math.exp(-Math.max(-100, Math.min(100, event.deltaY * unit)) / 100)
        latest.current.onTransform({ from, to: from, scale })
      } else {
        latest.current.onTransform({ from, to: { x: from.x - event.deltaX * unit, y: from.y - event.deltaY * unit }, scale: 1 })
      }
    }

    const controller = new AbortController()
    const { signal } = controller
    surface.addEventListener('pointerdown', down, { signal })
    // Observe the first move even when a mouse leaves the element before crossing the threshold.
    owner.addEventListener('pointermove', move, { signal })
    owner.addEventListener('pointerup', finish, { signal })
    owner.addEventListener('pointercancel', finish, { signal })
    owner.addEventListener('dragstart', event => {
      if (contacts.size) event.preventDefault()
    }, { capture: true, signal })
    owner.addEventListener('blur', cancel, { signal })
    surface.addEventListener('lostpointercapture', lost, { signal })
    surface.addEventListener('click', click, { capture: true, signal })
    surface.addEventListener('contextmenu', contextMenu, { capture: true, signal })
    surface.addEventListener('wheel', wheel, { passive: false, signal })
    return () => { controller.abort(); cancel() }
  }, [element, latest, options.disabled])

  return { ref, active }
}
