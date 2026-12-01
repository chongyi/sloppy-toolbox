import type { ReactNode } from 'react'
import type {
  AlertOptions,
  ConfirmOptions,
  ContextMenuItem,
  ContextMenuOptions,
  CustomDialogOptions,
  DialogAPI,
  DialogOptions,
  DialogResult,
  FeedbackText,
  HostUI,
  PromptOptions,
  ToastHandle,
  ToastType,
} from '@sloppy/tools-dev-sdk'

type DialogView =
  | { kind: 'alert'; options: AlertOptions; accept(): void }
  | { kind: 'confirm'; options: ConfirmOptions; accept(): void }
  | { kind: 'prompt'; options: PromptOptions; accept(value: string): void }
  | { kind: 'custom'; options: DialogOptions; Body(): ReactNode }

export interface DialogEntry {
  id: number
  owner: symbol
  view: DialogView
  opener: HTMLElement | null
  cancel(): void
}

interface Request {
  frame: DialogEntry
  children: Request[]
  settled: boolean
  resolveCancellation(): void
}

export interface ToastEntry {
  id: number
  owner: symbol
  type: ToastType
  message: FeedbackText
  revision: number
}

export interface ContextMenuEntry {
  id: number
  owner: symbol
  options: ContextMenuOptions
  opener: HTMLElement | null
  select(id: string): void
  cancel(): void
}

interface Snapshot {
  dialogs: DialogEntry[]
  toasts: ToastEntry[]
  menu: ContextMenuEntry | null
}

export interface FeedbackScope {
  id: symbol
  ui: HostUI
  dispose(): void
}

const inertToast: ToastHandle = { update() {}, dismiss() {} }

function opener() {
  if (typeof document === 'undefined') return null
  return document.activeElement instanceof HTMLElement ? document.activeElement : null
}

function findMenuAction<Id extends string>(
  items: readonly ContextMenuItem<Id>[],
  id: string,
): Id | undefined {
  for (const item of items) {
    if (item.type === 'separator' || item.disabled) continue
    if (item.type === 'submenu') {
      const match = findMenuAction(item.items, id)
      if (match !== undefined) return match
    } else if (item.id === id) {
      return item.id
    }
  }
}

/** 每个宿主一份。顶层与每个父弹窗各有一条队列，当前分支上的父内容保持挂载。 */
export class FeedbackStore {
  private sequence = 0
  private roots: Request[] = []
  private menu: { entry: ContextMenuEntry; resolveCancellation(): void } | null = null
  private listeners = new Set<() => void>()
  private snapshot: Snapshot = { dialogs: [], toasts: [], menu: null }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  getSnapshot = () => this.snapshot

  private publish(toasts = this.snapshot.toasts) {
    const dialogs: DialogEntry[] = []
    let current: Request | undefined = this.roots[0]
    while (current) {
      dialogs.push(current.frame)
      current = current.children[0]
    }
    this.snapshot = { dialogs, toasts, menu: this.menu?.entry ?? null }
    this.listeners.forEach(listener => listener())
  }

  private cancelBranch(request: Request) {
    request.children.splice(0).forEach(child => this.cancelBranch(child))
    request.settled = true
    request.resolveCancellation()
  }

  dismissToast = (id: number, revision?: number) => {
    const next = this.snapshot.toasts.filter(
      item => item.id !== id || (revision !== undefined && item.revision !== revision),
    )
    if (next.length !== this.snapshot.toasts.length) this.publish(next)
  }

  cancelMenu = () => this.menu?.entry.cancel()

  createScope(): FeedbackScope {
    const id = Symbol('feedback scope')
    let active = true

    const createDialog = (getParent?: () => Request): DialogAPI => {
      const request = <T>(
        cancelled: T,
        view: (submit: (value: T) => void, cancel: () => void, children: DialogAPI) => DialogView,
      ): Promise<T> => {
        const parent = getParent?.()
        if (!active || parent?.settled) return Promise.resolve(cancelled)
        return new Promise<T>(resolve => {
          const queue = parent?.children ?? this.roots
          const finish = (result: T) => {
            if (pending.settled) return
            pending.settled = true
            pending.children.splice(0).forEach(child => this.cancelBranch(child))
            queue.splice(queue.indexOf(pending), 1)
            resolve(result)
            this.publish()
          }

          const cancel = () => finish(cancelled)
          const pending: Request = {
            settled: false,
            children: [],
            resolveCancellation: () => resolve(cancelled),
            frame: {
              id: ++this.sequence,
              owner: id,
              opener: opener(),
              cancel,
              view: view(
                finish,
                cancel,
                createDialog(() => pending),
              ),
            },
          }
          queue.push(pending)
          this.publish()
        })
      }

      return {
        alert: options =>
          request<void>(undefined, submit => ({
            kind: 'alert',
            options,
            accept: () => submit(),
          })),
        confirm: options =>
          request<boolean>(false, submit => ({
            kind: 'confirm',
            options,
            accept: () => submit(true),
          })),
        prompt: options =>
          request<string | null>(null, submit => ({
            kind: 'prompt',
            options,
            accept: submit,
          })),
        open: <T>(options: CustomDialogOptions<T>) =>
          request<DialogResult<T>>({ status: 'cancelled' }, (finish, cancel, dialog) => ({
            kind: 'custom',
            options,
            Body: () =>
              options.render({
                submit: value => finish({ status: 'submitted', value }),
                cancel,
                dialog,
              }),
          })),
      }
    }

    const toast =
      (type: ToastType) =>
      (message: FeedbackText): ToastHandle => {
        if (!active) return inertToast
        const toastId = ++this.sequence
        this.publish([
          ...this.snapshot.toasts,
          { id: toastId, owner: id, type, message, revision: 0 },
        ])
        return {
          dismiss: () => {
            if (active) this.dismissToast(toastId)
          },
          update: change => {
            if (!active || !this.snapshot.toasts.some(item => item.id === toastId)) return
            this.publish(
              this.snapshot.toasts.map(item =>
                item.id === toastId
                  ? {
                      ...item,
                      type: change.type ?? item.type,
                      message: change.message ?? item.message,
                      revision: item.revision + 1,
                    }
                  : item,
              ),
            )
          },
        }
      }

    const openMenu = <Id extends string>(options: ContextMenuOptions<Id>): Promise<Id | null> => {
      if (!active) return Promise.resolve(null)
      const previous = this.menu
      let origin = opener()
      if (typeof HTMLElement !== 'undefined' && options.anchor instanceof HTMLElement) {
        origin = options.anchor
      } else if (previous && origin?.closest('[role="menu"]')) {
        origin = previous.entry.opener
      }
      return new Promise(resolve => {
        const finish = (result: Id | null) => {
          if (this.menu?.entry !== entry) return
          this.menu = null
          resolve(result)
          this.publish()
        }
        const entry: ContextMenuEntry = {
          id: ++this.sequence,
          owner: id,
          options,
          opener: origin,
          select: action => {
            const match = findMenuAction(options.items, action)
            if (match !== undefined) finish(match)
          },
          cancel: () => finish(null),
        }
        previous?.resolveCancellation()
        this.menu = { entry, resolveCancellation: () => resolve(null) }
        this.publish()
      })
    }

    return {
      id,
      ui: {
        dialog: createDialog(),
        contextMenu: { open: openMenu },
        toast: {
          success: toast('success'),
          info: toast('info'),
          warning: toast('warning'),
          error: toast('error'),
          loading: toast('loading'),
        },
      },
      dispose: () => {
        if (!active) return
        active = false
        if (this.menu?.entry.owner === id) {
          this.menu.resolveCancellation()
          this.menu = null
        }
        // 所有子弹窗继承同一个 owner，逐棵取消并结算尚在队列中的请求。
        for (const node of this.roots.filter(item => item.frame.owner === id)) {
          this.roots.splice(this.roots.indexOf(node), 1)
          this.cancelBranch(node)
        }
        this.publish(
          this.snapshot.toasts.filter(item => item.owner !== id || item.type !== 'loading'),
        )
      },
    }
  }
}
