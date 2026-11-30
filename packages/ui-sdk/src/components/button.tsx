import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { forwardRef, type ButtonHTMLAttributes } from 'react'

import { cn } from '../lib/utils'

const buttonVariants = cva('ui-button', {
  variants: {
    variant: {
      default: 'ui-button--primary',
      outline: 'ui-button--outline',
      secondary: 'ui-button--secondary',
      ghost: 'ui-button--ghost',
      link: 'ui-button--link',
      destructive: 'ui-button--destructive',
    },
    size: {
      default: 'ui-button--md',
      sm: 'ui-button--sm',
      lg: 'ui-button--lg',
      icon: 'ui-button--icon',
    },
  },
  defaultVariants: { variant: 'default', size: 'default' },
})

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  /** 将按钮样式和属性交给唯一的子元素，保留链接等元素自身的语义。 */
  asChild?: boolean
}

/** 原生按钮默认使用 type="button"，需要提交表单时显式传入 type="submit"。 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { asChild, className, variant, size, type, ...props },
  ref,
) {
  const Component = asChild ? Slot : 'button'

  return (
    <Component
      ref={ref}
      type={asChild ? undefined : (type ?? 'button')}
      data-slot="button"
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  )
})
