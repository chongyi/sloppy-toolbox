import * as Menu from '@radix-ui/react-dropdown-menu'
import { Check } from 'lucide-react'
import { type ComponentPropsWithoutRef } from 'react'

import { cn } from '../lib/utils'

export const DropdownMenu = Menu.Root
export const DropdownMenuTrigger = Menu.Trigger
export const DropdownMenuGroup = Menu.Group
export const DropdownMenuRadioGroup = Menu.RadioGroup

export function DropdownMenuItem({ className, ...props }: ComponentPropsWithoutRef<typeof Menu.Item>) {
  return <Menu.Item {...props} className={cn('ui-menu-item', className)} />
}

/** 将菜单内容挂载到 Portal，避免被触发器所在的滚动容器裁切。 */
export function DropdownMenuContent({
  className,
  sideOffset = 6,
  ...props
}: ComponentPropsWithoutRef<typeof Menu.Content>) {
  return (
    <Menu.Portal>
      <Menu.Content
        {...props}
        sideOffset={sideOffset}
        className={cn('ui-menu-content', className)}
      />
    </Menu.Portal>
  )
}

/** 通过所在 DropdownMenuRadioGroup 的值决定选中状态和勾选图标。 */
export function DropdownMenuRadioItem({
  className,
  children,
  ...props
}: ComponentPropsWithoutRef<typeof Menu.RadioItem>) {
  return (
    <Menu.RadioItem {...props} className={cn('ui-menu-item', className)}>
      {children}
      <Menu.ItemIndicator>
        <Check size={15} aria-hidden="true" />
      </Menu.ItemIndicator>
    </Menu.RadioItem>
  )
}
