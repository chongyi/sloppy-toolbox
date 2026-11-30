import type { ComponentProps, ReactNode } from 'react'
import { Button, type ButtonProps } from './button'
import { Input } from './input'
import { Textarea } from './textarea'
import { cn } from '../lib/utils'
import './groups.css'

export function InputGroup({
  className,
  prefix,
  suffix,
  children,
  ...props
}: Omit<ComponentProps<'div'>, 'prefix'> & { prefix?: ReactNode; suffix?: ReactNode }) {
  return (
    <div
      role="group"
      data-slot="input-group"
      {...props}
      className={cn('stui-input-group', className)}
    >
      {prefix != null && <InputGroupAddon>{prefix}</InputGroupAddon>}
      {children}
      {suffix != null && <InputGroupAddon align="inline-end">{suffix}</InputGroupAddon>}
    </div>
  )
}
export function InputGroupAddon({
  align = 'inline-start',
  className,
  onClick,
  ...props
}: ComponentProps<'div'> & {
  align?: 'inline-start' | 'inline-end' | 'block-start' | 'block-end'
}) {
  return (
    <div
      {...props}
      data-align={align}
      className={cn('stui-input-addon', className)}
      onClick={event => {
        onClick?.(event)
        if (
          event.defaultPrevented ||
          (event.target instanceof Element &&
            event.target.closest('button,a,input,textarea,select'))
        )
          return
        event.currentTarget
          .closest('[data-slot="input-group"]')
          ?.querySelector<HTMLElement>('input:enabled, textarea:enabled')
          ?.focus()
      }}
    />
  )
}
export function InputGroupInput({ className, ...props }: ComponentProps<typeof Input>) {
  return <Input {...props} className={cn('stui-input-inner', className)} />
}
export function InputGroupTextarea({ className, ...props }: ComponentProps<typeof Textarea>) {
  return <Textarea {...props} className={cn('stui-input-inner', className)} />
}
export function InputGroupButton({ variant = 'ghost', size = 'sm', ...props }: ButtonProps) {
  return <Button variant={variant} size={size} {...props} />
}
export function InputGroupText(props: ComponentProps<'span'>) {
  return <span {...props} />
}
