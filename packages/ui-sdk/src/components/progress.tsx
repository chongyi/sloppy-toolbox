import * as Radix from '@radix-ui/react-progress'
import type { ComponentProps } from 'react'
import { cn } from '../lib/utils'
import './progress.css'

export const ProgressIndicator = Radix.Indicator
export function Progress({
  className,
  value = null,
  max = 100,
  children,
  ...props
}: ComponentProps<typeof Radix.Root>) {
  const limit = Number.isFinite(max) && max > 0 ? max : 100
  const current =
    typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.min(value, limit)) : null
  return (
    <Radix.Root {...props} value={current} max={limit} className={cn('stui-progress', className)}>
      {children ?? (
        <Radix.Indicator
          className="stui-progress-fill"
          style={current === null ? undefined : { width: (current / limit) * 100 + '%' }}
        />
      )}
    </Radix.Root>
  )
}
