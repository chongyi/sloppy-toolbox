import * as Dialog from '@radix-ui/react-dialog'
import { type ReactNode } from 'react'

import { cn } from '../lib/utils'

export const Sheet = Dialog.Root
export const SheetTrigger = Dialog.Trigger
export const SheetClose = Dialog.Close
export const SheetTitle = Dialog.Title

/** 显示带遮罩的侧边面板。子元素应包含 SheetTitle，为对话框提供可访问名称。 */
export function SheetContent({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <Dialog.Portal>
      <Dialog.Overlay className="ui-sheet-overlay" />
      <Dialog.Content aria-describedby={undefined} className={cn('ui-sheet', className)}>
        {children}
      </Dialog.Content>
    </Dialog.Portal>
  )
}
