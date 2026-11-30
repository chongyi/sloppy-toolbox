import * as Dialog from '@radix-ui/react-dialog'
import * as Toast from '@radix-ui/react-toast'
import { Check, CircleAlert, Info, LoaderCircle, TriangleAlert, X } from 'lucide-react'
import {
  Component,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { HostUIProvider, type FeedbackText, type Locale } from '@sloppy/tools-dev-sdk'
import { Button, Input } from '@sloppy/ui-sdk'
import { type DialogEntry, type FeedbackScope, FeedbackStore } from './FeedbackStore'
import './Feedback.css'

const copy = {
  en: {
    ok: 'OK',
    confirm: 'Confirm',
    cancel: 'Cancel',
    close: 'Close',
    input: 'Value',
    notifications: 'Notifications',
    region: 'Notifications ({hotkey})',
    dismiss: 'Dismiss notification',
  },
  'zh-CN': {
    ok: '确定',
    confirm: '确认',
    cancel: '取消',
    close: '关闭',
    input: '输入内容',
    notifications: '通知',
    region: '通知（{hotkey}）',
    dismiss: '关闭通知',
  },
}

function label(value: FeedbackText | undefined, locale: Locale) {
  return typeof value === 'string' ? value : value?.[locale]
}

interface FeedbackContextValue {
  store: FeedbackStore
  slots: ReadonlyMap<number, HTMLDivElement>
}
const FeedbackContext = createContext<FeedbackContextValue | null>(null)

function useFeedback() {
  const context = useContext(FeedbackContext)
  if (!context) throw new Error('Missing host feedback provider')
  return context
}

export function useFeedbackStore() {
  return useFeedback().store
}

class BodyBoundary extends Component<{ cancel(): void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch() {
    this.props.cancel()
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

/** Portal 从插件的叶路由渲染，DOM 目标位于同一个宿主弹窗视口。 */
export function ToolFeedbackOutlet({ scope }: { scope: FeedbackScope }) {
  const { slots, store } = useFeedback()
  const { dialogs } = useSyncExternalStore(store.subscribe, store.getSnapshot)
  return (
    <>
      {dialogs.map(({ id, owner, view, cancel }) => {
        const target = slots.get(id)
        if (owner !== scope.id || !target || view.kind !== 'custom') return null
        return createPortal(
          <BodyBoundary cancel={cancel}>
            <view.Body />
          </BodyBoundary>,
          target,
          id,
        )
      })}
    </>
  )
}

type AttachSlot = (id: number, element: HTMLDivElement | null) => void

function DialogFrame({
  frame,
  locale,
  container,
  hostOwner,
  attach,
  store,
  depth,
}: {
  frame: DialogEntry
  locale: Locale
  container: HTMLElement
  hostOwner: symbol
  attach: AttachSlot
  store: FeedbackStore
  depth: number
}) {
  const { view } = frame
  const t = copy[locale]
  const [value, setValue] = useState(
    view.kind === 'prompt' ? (view.options.defaultValue ?? '') : '',
  )
  const input = useRef<HTMLInputElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const cancelButton = useRef<HTMLButtonElement>(null)
  const submitButton = useRef<HTMLButtonElement>(null)
  const setSlot = useCallback(
    (node: HTMLDivElement | null) => attach(frame.id, node),
    [attach, frame.id],
  )
  const description = label(view.options.description, locale)

  return (
    <Dialog.Root
      open
      onOpenChange={open => {
        if (!open) frame.cancel()
      }}
    >
      <Dialog.Portal container={container}>
        <Dialog.Overlay className="feedback-overlay" style={{ zIndex: 100 + depth * 2 }} />
        <Dialog.Content
          ref={content}
          className="feedback-dialog"
          style={{ zIndex: 101 + depth * 2 }}
          data-feedback-frame={frame.id}
          {...(!description && { 'aria-describedby': undefined })}
          onInteractOutside={event => {
            // 自定义主体由插件树 portal 过来，DOM 仍在这里。跨包的 Radix 不能仅靠 React 事件确认归属。
            if (event.target instanceof Node && content.current?.contains(event.target))
              event.preventDefault()
          }}
          onEscapeKeyDown={event => {
            // Radix 在 document capture 阶段运行。先让当前弹窗里的选单/浮层响应这一次 Escape。
            const popup = content.current?.querySelector(
              '[role="combobox"][aria-expanded="true"], [aria-haspopup][aria-expanded="true"]',
            )
            if (event.isComposing || popup) event.preventDefault()
          }}
          onOpenAutoFocus={event => {
            const preferred = input.current ?? cancelButton.current ?? submitButton.current
            if (preferred) {
              event.preventDefault()
              preferred.focus()
            }
          }}
          onCloseAutoFocus={event => {
            event.preventDefault()
            const next = store.getSnapshot().dialogs.at(-1)
            const openerFrame = frame.opener
              ?.closest('[data-feedback-frame]')
              ?.getAttribute('data-feedback-frame')
            if (next && String(next.id) !== openerFrame) return
            if (frame.opener?.isConnected) frame.opener.focus()
            else if (!next) document.getElementById('main-content')?.focus()
          }}
        >
          <div className="feedback-panel">
            <div className="feedback-heading">
              <Dialog.Title className="feedback-title">
                {label(view.options.title, locale)}
              </Dialog.Title>
              <Dialog.Close asChild>
                <Button variant="ghost" size="icon" aria-label={t.close}>
                  <X size={17} />
                </Button>
              </Dialog.Close>
            </div>
            {description && (
              <Dialog.Description className="feedback-description">
                {description}
              </Dialog.Description>
            )}
            {view.kind === 'custom' ? (
              frame.owner === hostOwner ? (
                <BodyBoundary cancel={frame.cancel}>
                  <view.Body />
                </BodyBoundary>
              ) : (
                <div ref={setSlot} className="feedback-custom-body" />
              )
            ) : (
              <form
                onSubmit={event => {
                  event.preventDefault()
                  if (view.kind === 'prompt') view.accept(value)
                  else view.accept()
                }}
              >
                {view.kind === 'prompt' && (
                  <label className="feedback-field">
                    <span>{label(view.options.inputLabel, locale) ?? t.input}</span>
                    <Input
                      ref={input}
                      value={value}
                      onChange={event => setValue(event.target.value)}
                      placeholder={label(view.options.placeholder, locale)}
                    />
                  </label>
                )}
                <div className="feedback-actions">
                  {view.kind !== 'alert' && (
                    <Button ref={cancelButton} variant="outline" onClick={frame.cancel}>
                      {label(view.options.cancelLabel, locale) ?? t.cancel}
                    </Button>
                  )}
                  <Button
                    ref={submitButton}
                    type="submit"
                    variant={
                      view.kind !== 'alert' && view.options.destructive ? 'destructive' : 'default'
                    }
                  >
                    {label(view.options.confirmLabel, locale) ??
                      (view.kind === 'confirm' ? t.confirm : t.ok)}
                  </Button>
                </div>
              </form>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

const icons = {
  success: Check,
  error: CircleAlert,
  warning: TriangleAlert,
  loading: LoaderCircle,
  info: Info,
}

function Viewport({
  store,
  hostOwner,
  locale,
  container,
  attach,
}: {
  store: FeedbackStore
  hostOwner: symbol
  locale: Locale
  container: HTMLElement
  attach: AttachSlot
}) {
  const { dialogs, toasts } = useSyncExternalStore(store.subscribe, store.getSnapshot)
  const t = copy[locale]
  return (
    <>
      {dialogs.map((frame, depth) => (
        <DialogFrame
          key={frame.id}
          frame={frame}
          depth={depth}
          hostOwner={hostOwner}
          locale={locale}
          container={container}
          store={store}
          attach={attach}
        />
      ))}
      {createPortal(
        <Toast.Provider label={t.notifications} duration={5000} swipeDirection="right">
          {toasts.map(item => {
            const Icon = icons[item.type]
            return (
              <Toast.Root
                key={item.id + '-' + item.revision}
                open
                onOpenChange={open => {
                  if (!open) store.dismissToast(item.id, item.revision)
                }}
                duration={item.type === 'loading' ? Infinity : 5000}
                type={
                  item.type === 'error' || item.type === 'warning' ? 'foreground' : 'background'
                }
                className="feedback-toast"
                data-type={item.type}
              >
                <Icon className="feedback-toast-icon" size={19} aria-hidden="true" />
                <Toast.Description>{label(item.message, locale)}</Toast.Description>
                <Toast.Close asChild>
                  <Button variant="ghost" size="icon" aria-label={t.dismiss}>
                    <X size={15} />
                  </Button>
                </Toast.Close>
              </Toast.Root>
            )
          })}
          <Toast.Viewport className="feedback-toasts" label={t.region} />
        </Toast.Provider>,
        container,
      )}
    </>
  )
}

/** 工作台和 playground 共用的唯一 DOM 容器。 */
export function FeedbackRoot({
  children,
  store,
  scope,
  locale,
}: {
  children: ReactNode
  store: FeedbackStore
  scope: FeedbackScope
  locale: Locale
}) {
  const [container, setContainer] = useState<HTMLDivElement | null>(null)
  const [slots, setSlots] = useState<ReadonlyMap<number, HTMLDivElement>>(() => new Map())
  const epoch = useRef(0)
  useEffect(() => {
    const current = ++epoch.current
    return () => {
      queueMicrotask(() => {
        if (epoch.current === current) scope.dispose()
      })
    }
  }, [scope])

  const attach = useCallback<AttachSlot>(
    (id, element) =>
      setSlots(previous => {
        if ((previous.get(id) ?? null) === element) return previous
        const next = new Map(previous)
        if (element) next.set(id, element)
        else next.delete(id)
        return next
      }),
    [],
  )
  const context = useMemo(() => ({ store, slots }), [store, slots])
  return (
    <FeedbackContext.Provider value={context}>
      <HostUIProvider ui={scope.ui}>
        {children}
        <div ref={setContainer} data-feedback-root="" />
        {container && (
          <Viewport
            store={store}
            hostOwner={scope.id}
            locale={locale}
            container={container}
            attach={attach}
          />
        )}
      </HostUIProvider>
    </FeedbackContext.Provider>
  )
}
