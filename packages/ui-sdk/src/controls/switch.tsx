import type { ComponentProps } from 'react'
import { Switch as Root } from '../components/switch'

export type SwitchProps = Omit<ComponentProps<typeof Root>, 'onChange' | 'onCheckedChange'> & {
  onChange?: (checked: boolean) => void
}
export function Switch({ onChange, ...props }: SwitchProps) {
  return <Root {...props} onCheckedChange={onChange} />
}
