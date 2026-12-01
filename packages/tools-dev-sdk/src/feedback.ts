import type { ComponentType, ReactNode, SVGProps } from 'react'
import type { Localized } from './index'

/** 插件可传入当前语言的文案，也可以让宿主随语言切换重新解析文案。 */
export type FeedbackText = string | Localized

export interface DialogOptions {
  title: FeedbackText
  description?: FeedbackText
}

export interface AlertOptions extends DialogOptions {
  confirmLabel?: FeedbackText
}

export interface ConfirmOptions extends AlertOptions {
  cancelLabel?: FeedbackText
  destructive?: boolean
}

export interface PromptOptions extends ConfirmOptions {
  defaultValue?: string
  inputLabel?: FeedbackText
  placeholder?: FeedbackText
}

export type DialogResult<T> = { status: 'submitted'; value: T } | { status: 'cancelled' }

export interface DialogControls<T> {
  submit(value: T): void
  cancel(): void
  /** 在当前弹窗之上打开子弹窗，父表单保持挂载。 */
  dialog: DialogAPI
}

export interface CustomDialogOptions<T> extends DialogOptions {
  render(controls: DialogControls<T>): ReactNode
}

export interface DialogAPI {
  alert(options: AlertOptions): Promise<void>
  confirm(options: ConfirmOptions): Promise<boolean>
  prompt(options: PromptOptions): Promise<string | null>
  open<T>(options: CustomDialogOptions<T>): Promise<DialogResult<T>>
}

export type ToastType = 'success' | 'info' | 'warning' | 'error' | 'loading'
export interface ToastUpdate {
  type?: ToastType
  message?: FeedbackText
}
export interface ToastHandle {
  update(change: ToastUpdate): void
  dismiss(): void
}
export type ToastAPI = Record<ToastType, (message: FeedbackText) => ToastHandle>

/** 坐标使用与 PointerEvent.clientX / clientY 相同的视口坐标系。 */
export type ContextMenuAnchor = Element | { x: number; y: number }

interface ContextMenuItemOptions {
  label: FeedbackText
  icon?: ComponentType<SVGProps<SVGSVGElement>>
  disabled?: boolean
}

export type ContextMenuItem<Id extends string = string> =
  | (ContextMenuItemOptions & { type?: 'action'; id: Id })
  | { type: 'separator' }
  | (ContextMenuItemOptions & { type: 'submenu'; items: readonly ContextMenuItem<Id>[] })

export interface ContextMenuOptions<Id extends string = string> {
  anchor: ContextMenuAnchor
  /** 供辅助技术朗读的菜单名称。 */
  label: FeedbackText
  items: readonly ContextMenuItem<Id>[]
}

export interface ContextMenuAPI {
  /** 选中时返回动作 ID。关闭、替换或离开页面时返回 null。 */
  open<const Id extends string>(options: ContextMenuOptions<Id>): Promise<Id | null>
}

export interface HostUI {
  dialog: DialogAPI
  toast: ToastAPI
  contextMenu: ContextMenuAPI
}
