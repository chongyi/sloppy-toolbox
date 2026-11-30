import type { ComponentProps, ReactNode } from 'react'
import { Button, type ButtonProps } from './button'
import { cn } from '../lib/utils'
import './groups.css'

export interface ButtonGroupItem extends Omit<ButtonProps, 'children'> {
  key: string
  label: ReactNode
  pressed?: boolean
}
export interface ButtonGroupProps extends ComponentProps<'div'> {
  orientation?: 'horizontal' | 'vertical'
  items?: readonly ButtonGroupItem[]
}
export function ButtonGroup({
  orientation = 'horizontal',
  className,
  items,
  children,
  ...props
}: ButtonGroupProps) {
  return (
    <div
      role="group"
      {...props}
      className={cn('stui-button-group', className)}
      data-orientation={orientation}
    >
      {items?.map(({ key, label, pressed, variant = 'outline', ...button }) => (
        <Button key={key} {...button} variant={variant} aria-pressed={pressed}>
          {label}
        </Button>
      )) ?? children}
    </div>
  )
}
export function ButtonGroupSeparator({ className, ...props }: ComponentProps<'span'>) {
  return <span aria-hidden="true" {...props} className={cn('stui-group-separator', className)} />
}
export function ButtonGroupText({ className, ...props }: ComponentProps<'span'>) {
  return <span {...props} className={cn('stui-group-text', className)} />
}
