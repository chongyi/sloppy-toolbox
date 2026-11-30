import * as Radix from '@radix-ui/react-switch'
import type { ComponentProps } from 'react'
import { cn } from '../lib/utils'
import './switch.css'

export const SwitchThumb = Radix.Thumb
export function Switch({ className, children, ...props }: ComponentProps<typeof Radix.Root>) {
  return (
    <Radix.Root {...props} className={cn('stui-switch', className)}>
      {children ?? <Radix.Thumb className="stui-switch-thumb" />}
    </Radix.Root>
  )
}
