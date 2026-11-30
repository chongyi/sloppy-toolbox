import { useState, type ComponentProps, type ReactElement, type ReactNode } from 'react'
import {
  Tooltip as Root,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '../components/tooltip'
import { overlayContainer } from '../lib/overlay'

export type TooltipProps = Omit<ComponentProps<typeof Root>, 'children'> &
  Pick<ComponentProps<typeof TooltipContent>, 'side' | 'align' | 'className'> & {
    content: ReactNode
    children: ReactElement
  }
export function Tooltip({ children, content, side, align, className, ...props }: TooltipProps) {
  const [trigger, setTrigger] = useState<HTMLButtonElement | null>(null)
  return (
    <TooltipProvider delayDuration={400}>
      <Root {...props}>
        <TooltipTrigger asChild ref={setTrigger}>
          {children}
        </TooltipTrigger>
        <TooltipContent
          container={overlayContainer(trigger)}
          side={side}
          align={align}
          className={className}
        >
          {content}
        </TooltipContent>
      </Root>
    </TooltipProvider>
  )
}
