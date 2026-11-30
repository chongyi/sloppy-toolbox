import * as Radix from '@radix-ui/react-popover'
import { createContext, useContext, type ComponentProps } from 'react'
import { cn } from '../lib/utils'
import {
  overlayContainer,
  useModalEscape,
  useOverlayRef,
  useOverlayRoot,
  type OverlayRoot,
} from '../lib/overlay'
import './overlays.css'

const PopoverContext = createContext<OverlayRoot | null>(null)
function usePopoverRoot() {
  const root = useContext(PopoverContext)
  if (!root) throw new Error('Popover parts must be rendered inside Popover.')
  return root
}
export function Popover(props: ComponentProps<typeof Radix.Root>) {
  const root = useOverlayRoot(props)
  return (
    <PopoverContext.Provider value={root}>
      <Radix.Root {...props} open={root.open} onOpenChange={root.change} />
    </PopoverContext.Provider>
  )
}
export function PopoverTrigger({ ref, ...props }: ComponentProps<typeof Radix.Trigger>) {
  const trigger = useOverlayRef(ref, usePopoverRoot().setTrigger)
  return <Radix.Trigger {...props} ref={trigger} />
}
export const PopoverAnchor = Radix.Anchor
export const PopoverClose = Radix.Close
export function PopoverContent({
  container,
  className,
  sideOffset = 5,
  ref,
  onEscapeKeyDown,
  ...props
}: ComponentProps<typeof Radix.Content> & { container?: HTMLElement | null }) {
  const root = usePopoverRoot()
  const content = useModalEscape(root, ref, onEscapeKeyDown)
  return (
    <Radix.Portal container={container ?? overlayContainer(root.trigger)}>
      <Radix.Content
        {...props}
        ref={content}
        onEscapeKeyDown={onEscapeKeyDown}
        sideOffset={sideOffset}
        className={cn('stui-popover', className)}
      />
    </Radix.Portal>
  )
}
