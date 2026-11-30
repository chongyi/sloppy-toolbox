import * as Radix from '@radix-ui/react-tooltip'
import type { ComponentProps } from 'react'
import { cn } from '../lib/utils'
import { overlayContainer } from '../lib/overlay'
import './overlays.css'

export const TooltipProvider = Radix.Provider
export const Tooltip = Radix.Root
export const TooltipTrigger = Radix.Trigger
export function TooltipContent({
  container,
  className,
  sideOffset = 5,
  ...props
}: ComponentProps<typeof Radix.Content> & { container?: HTMLElement | null }) {
  return (
    <Radix.Portal container={container ?? overlayContainer()}>
      <Radix.Content {...props} sideOffset={sideOffset} className={cn('stui-tooltip', className)} />
    </Radix.Portal>
  )
}
