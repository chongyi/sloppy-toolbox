import type { ComponentProps, ReactElement, ReactNode } from 'react'
import { Popover as Root, PopoverContent, PopoverTrigger } from '../components/popover'

export type PopoverProps = Omit<ComponentProps<typeof Root>, 'children'> &
  Pick<
    ComponentProps<typeof PopoverContent>,
    'side' | 'align' | 'className' | 'aria-label' | 'onOpenAutoFocus'
  > & { content: ReactNode; children: ReactElement }
export function Popover({
  children,
  content,
  side,
  align,
  className,
  'aria-label': label,
  onOpenAutoFocus,
  ...props
}: PopoverProps) {
  return (
    <Root {...props}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent
        side={side}
        align={align}
        className={className}
        aria-label={label}
        onOpenAutoFocus={onOpenAutoFocus}
      >
        {content}
      </PopoverContent>
    </Root>
  )
}
