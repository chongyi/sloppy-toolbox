import type { ReactNode } from 'react'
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

export interface HostUI {
  dialog: DialogAPI
  toast: ToastAPI
}
