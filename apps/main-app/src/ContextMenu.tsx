import { ContextMenu as Menu } from '@base-ui/react/context-menu'
import type { ContextMenuItem, FeedbackText, Locale } from '@sloppy/tools-dev-sdk'
import { overlayContainer } from '@sloppy/ui-sdk/lib/overlay'
import { ChevronRight } from 'lucide-react'
import { useCallback, useLayoutEffect, useMemo, useState } from 'react'
import { flushSync } from 'react-dom'
import type { ContextMenuEntry } from './FeedbackStore'

interface MenuContentProps {
  items: readonly ContextMenuItem[]
  label: FeedbackText
  locale: Locale
  container: HTMLElement
  anchor?: Menu.Positioner.Props['anchor']
  select(id: string): void
  dismiss(): void
}

function focusMenuItem(popup: HTMLDivElement) {
  const current = popup.querySelector<HTMLElement>('[role="menuitem"][tabindex="0"]')
  const first = popup.querySelector<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])')
  const target = current ?? first ?? popup
  target.focus({ preventScroll: true })
}

// shadcn's Base UI composition also accepts a virtual anchor for imperative opens.
function MenuContent({ items, label, locale, container, anchor, select, dismiss }: MenuContentProps) {
  const atRoot = !!anchor
  const focusFirst = useCallback((popup: HTMLDivElement | null) => {
    if (!atRoot || !popup) return
    // The primitive registers items in a layout effect. Focusing after that
    // commit sets both DOM focus and the keyboard navigation index.
    queueMicrotask(() => {
      if (popup.isConnected && !popup.contains(popup.ownerDocument.activeElement)) focusMenuItem(popup)
    })
  }, [atRoot])
  return (
    <Menu.Portal container={container} className="feedback-menu-portal">
      <Menu.Positioner anchor={anchor} side={atRoot ? 'bottom' : 'inline-end'} align="start"
        sideOffset={2} alignOffset={0} collisionPadding={8}>
        <Menu.Popup ref={focusFirst} data-slot="context-menu-content" className="ui-menu-content feedback-menu"
          aria-label={typeof label === 'string' ? label : label[locale]}
          finalFocus={atRoot ? false : undefined}
          onFocus={event => {
            if (atRoot && event.target === event.currentTarget) focusMenuItem(event.currentTarget)
          }}
          onKeyDown={event => {
            if (event.key === 'Tab') {
              event.stopPropagation()
              dismiss()
            }
          }}
          onContextMenu={event => event.preventDefault()}>
          <Menu.Group>
            {items.map((item, index) => {
              if (item.type === 'separator') {
                return <Menu.Separator key={index} className="feedback-menu-separator" />
              }
              const text = typeof item.label === 'string' ? item.label : item.label[locale]
              const Icon = item.icon
              const content = <>
                {Icon && <span className="feedback-menu-icon" inert aria-hidden="true"><Icon /></span>}
                <span>{text}</span>
              </>
              // Base UI visits disabled items during arrow navigation. Keep unavailable
              // commands visible to assistive technology and outside the roving list.
              if (item.disabled) {
                return (
                  <div key={index} role="menuitem" aria-disabled="true" data-disabled=""
                    aria-haspopup={item.type === 'submenu' ? 'menu' : undefined} className="ui-menu-item">
                    {content}
                    {item.type === 'submenu' && <ChevronRight className="feedback-menu-chevron" aria-hidden="true" />}
                  </div>
                )
              }
              if (item.type === 'submenu') {
                return (
                  <Menu.SubmenuRoot key={index}>
                    <Menu.SubmenuTrigger className="ui-menu-item">
                      {content}<ChevronRight className="feedback-menu-chevron" aria-hidden="true" />
                    </Menu.SubmenuTrigger>
                    <MenuContent items={item.items} label={item.label} locale={locale}
                      container={container} select={select} dismiss={dismiss} />
                  </Menu.SubmenuRoot>
                )
              }
              return (
                <Menu.Item key={index} className="ui-menu-item"
                  closeOnClick={false} onClick={() => select(item.id)}>
                  {content}
                </Menu.Item>
              )
            })}
          </Menu.Group>
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  )
}

export function HostContextMenu({ entry, locale, container, activeDialog }: {
  entry: ContextMenuEntry
  locale: Locale
  container: HTMLElement
  activeDialog?: number
}) {
  const { options, opener } = entry
  const origin = options.anchor
  const anchor = useMemo(() => origin instanceof Element ? origin : {
    getBoundingClientRect: () => new DOMRect(origin.x, origin.y, 0, 0),
  }, [origin])
  // Keep the portal in the original focus scope even if the modal is removed.
  const [target] = useState(() => overlayContainer(origin instanceof Element ? origin : opener) ?? container)
  const ownerFrame = target.closest<HTMLElement>('[data-feedback-frame]')?.dataset.feedbackFrame
  useLayoutEffect(() => {
    if (ownerFrame !== activeDialog?.toString() || !target.isConnected) {
      entry.cancel()
      return
    }
    // The primitive's long-press grace period also suppresses outside clicks
    // after an imperative open. A new pointerdown always starts a new gesture.
    const outsidePress = (event: PointerEvent) => {
      if (event.target instanceof Element && !event.target.closest('[data-slot="context-menu-content"]')) {
        entry.cancel()
      }
    }
    const doc = target.ownerDocument
    doc.addEventListener('pointerdown', outsidePress, true)
    return () => doc.removeEventListener('pointerdown', outsidePress, true)
  }, [entry, target, ownerFrame, activeDialog])

  function restoreFocus() {
    if (opener?.isConnected) opener.focus({ preventScroll: true })
  }
  function dismiss() {
    flushSync(() => entry.cancel())
    restoreFocus()
  }

  return (
    <Menu.Root open onOpenChange={(open, details) => {
      if (open) return
      if (details.reason === 'escape-key') dismiss()
      else entry.cancel()
    }}>
      <MenuContent items={options.items} label={options.label} locale={locale} container={target}
        anchor={anchor} dismiss={dismiss} select={id => {
          flushSync(() => entry.select(id))
          // Return focus before a selected action opens a dialog or focuses its result.
          restoreFocus()
        }} />
    </Menu.Root>
  )
}
