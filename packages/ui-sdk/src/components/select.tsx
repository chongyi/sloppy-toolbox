import * as Radix from '@radix-ui/react-select'
import { Check, ChevronDown } from 'lucide-react'
import { createContext, useContext, type ComponentProps } from 'react'
import { cn } from '../lib/utils'
import {
  overlayContainer,
  useModalEscape,
  useOverlayRef,
  useOverlayRoot,
  type OverlayRoot,
} from '../lib/overlay'
import './select.css'

const SelectContext = createContext<OverlayRoot | null>(null)
function useSelectRoot() {
  const root = useContext(SelectContext)
  if (!root) throw new Error('Select parts must be rendered inside Select.')
  return root
}
export function Select(props: ComponentProps<typeof Radix.Root>) {
  const root = useOverlayRoot(props)
  return (
    <SelectContext.Provider value={root}>
      <Radix.Root {...props} open={root.open} onOpenChange={root.change} />
    </SelectContext.Provider>
  )
}
export const SelectValue = Radix.Value
export const SelectGroup = Radix.Group
export const SelectSeparator = Radix.Separator
export function SelectLabel({ className, ...props }: ComponentProps<typeof Radix.Label>) {
  return <Radix.Label {...props} className={cn('stui-choice-label', className)} />
}
export function SelectTrigger({
  className,
  children,
  ref,
  ...props
}: ComponentProps<typeof Radix.Trigger>) {
  const trigger = useOverlayRef(ref, useSelectRoot().setTrigger)
  return (
    <Radix.Trigger {...props} ref={trigger} className={cn('stui-choice-trigger', className)}>
      {children}
      <Radix.Icon asChild>
        <ChevronDown size={15} aria-hidden="true" />
      </Radix.Icon>
    </Radix.Trigger>
  )
}
export function SelectContent({
  container,
  className,
  children,
  position = 'popper',
  sideOffset = 4,
  ref,
  onEscapeKeyDown,
  ...props
}: ComponentProps<typeof Radix.Content> & { container?: HTMLElement | null }) {
  const root = useSelectRoot()
  const content = useModalEscape(root, ref, onEscapeKeyDown)
  return (
    <Radix.Portal container={container ?? overlayContainer(root.trigger)}>
      <Radix.Content
        {...props}
        ref={content}
        onEscapeKeyDown={onEscapeKeyDown}
        className={cn('stui-choice-popup', className)}
        position={position}
        sideOffset={sideOffset}
      >
        <Radix.Viewport>{children}</Radix.Viewport>
      </Radix.Content>
    </Radix.Portal>
  )
}
export function SelectItem({ className, children, ...props }: ComponentProps<typeof Radix.Item>) {
  return (
    <Radix.Item {...props} className={cn('stui-choice-item', className)}>
      <Radix.ItemText>{children}</Radix.ItemText>
      <Radix.ItemIndicator>
        <Check size={15} aria-hidden="true" />
      </Radix.ItemIndicator>
    </Radix.Item>
  )
}
