import { useCallback, useEffect, useState, type Ref } from 'react'

/** Keep portalled content inside its owning modal's focus and pointer boundary. */
export function overlayContainer(anchor?: Element | null): HTMLElement | undefined {
  const element = anchor ?? (typeof document !== 'undefined' ? document.activeElement : null)
  return element?.closest<HTMLElement>('[role="dialog"], [role="alertdialog"]') ?? undefined
}

interface OpenProps {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
}

export function useOverlayRoot({ open, defaultOpen = false, onOpenChange }: OpenProps) {
  const [internal, setInternal] = useState(defaultOpen)
  const [trigger, setTrigger] = useState<HTMLElement | null>(null)
  const change = useCallback(
    (next: boolean) => {
      if (open === undefined) setInternal(next)
      onOpenChange?.(next)
    },
    [open, onOpenChange],
  )
  return { open: open ?? internal, change, trigger, setTrigger }
}
export type OverlayRoot = ReturnType<typeof useOverlayRoot>

/** Compose native refs, including the optional React 19 callback-ref cleanup. */
export function useOverlayRef<T extends HTMLElement>(
  ref: Ref<T> | undefined,
  setNode: (node: T | null) => void,
) {
  return useCallback(
    (node: T | null) => {
      setNode(node)
      if (typeof ref === 'function') {
        const cleanup = ref(node)
        if (typeof cleanup === 'function')
          return () => {
            setNode(null)
            cleanup()
          }
      } else if (ref) {
        ref.current = node
      }
    },
    [ref, setNode],
  )
}

/**
 * Radix layers from separately built remotes do not share a dismissal stack. Inside
 * a modal, let the focused child inspect the original Escape before the parent's
 * document-capture listener cancels it. Outside a modal Radix owns dismissal.
 */
export function useModalEscape<T extends HTMLElement>(
  root: OverlayRoot,
  ref: Ref<T> | undefined,
  onEscapeKeyDown?: (event: KeyboardEvent) => void,
) {
  const [content, setContent] = useState<T | null>(null)
  const mergedRef = useOverlayRef(ref, setContent)
  const { open, change, trigger } = root
  useEffect(() => {
    const modal = overlayContainer(trigger)
    const view = content?.ownerDocument.defaultView
    if (!open || !content || !modal || !view) return
    const keyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.isComposing || event.defaultPrevented) return
      const target = event.target
      if (!(target instanceof Node) || !(content.contains(target) || trigger?.contains(target)))
        return
      // A nested menu or combobox gets its own Escape first.
      if (
        content.querySelector(
          '[aria-expanded="true"][aria-haspopup], [role="combobox"][aria-expanded="true"]',
        )
      )
        return
      onEscapeKeyDown?.(event)
      if (!event.defaultPrevented) change(false)
      event.preventDefault()
      event.stopPropagation()
    }
    view.addEventListener('keydown', keyDown, true)
    return () => view.removeEventListener('keydown', keyDown, true)
  }, [open, change, content, trigger, onEscapeKeyDown])
  return mergedRef
}
