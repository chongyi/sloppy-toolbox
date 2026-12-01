import {
  createContext,
  useContext,
  useEffect,
  useId,
  useState,
  useSyncExternalStore,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type ReactNode,
} from 'react'

import { Sheet, SheetContent, SheetTitle, SheetTrigger } from './sheet'

const breakpoint = '(max-width: 767px)'
const isMobileScreen = () => window.matchMedia(breakpoint).matches
const subscribeControlled = () => () => {}

function subscribeScreen(notify: () => void) {
  const query = window.matchMedia(breakpoint)
  query.addEventListener('change', notify)
  return () => query.removeEventListener('change', notify)
}

interface SidebarState {
  id: string
  isMobile: boolean
  open: boolean
  openMobile: boolean
  setOpenMobile: (open: boolean) => void
  toggleSidebar: () => void
}

const SidebarContext = createContext<SidebarState | null>(null)

/** 读取最近一层 SidebarProvider 的侧栏状态与切换方法。 */
export function useSidebar() {
  const state = useContext(SidebarContext)
  if (!state) throw new Error('Sidebar requires a SidebarProvider.')

  return state
}

/** 分别管理桌面侧栏与移动抽屉的展开状态，并提供 Ctrl/Cmd+B 快捷键。 */
export function SidebarProvider({
  children, isMobile: controlledMobile, mobileShortcut = true, ...props
}: HTMLAttributes<HTMLDivElement> & { isMobile?: boolean; mobileShortcut?: boolean }) {
  const id = useId()
  const isMobile = useSyncExternalStore(
    controlledMobile === undefined ? subscribeScreen : subscribeControlled,
    () => controlledMobile ?? isMobileScreen(),
    () => controlledMobile ?? false,
  )
  const [open, setOpen] = useState(true)
  const [openMobile, setOpenMobile] = useState(false)

  // 返回桌面时收起抽屉，下次进入窄屏时从关闭状态开始。
  useEffect(() => {
    if (!isMobile) setOpenMobile(false)
  }, [isMobile])

  function toggleSidebar() {
    if (isMobile) setOpenMobile(current => !current)
    else setOpen(current => !current)
  }

  useEffect(() => {
    if (isMobile && !mobileShortcut) return
    function onKeyDown(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'b') {
        // 在编辑区域保留浏览器或编辑器自己的快捷键。
        if (
          event.target instanceof HTMLElement &&
          event.target.closest('input,textarea,[contenteditable=true]')
        ) {
          return
        }

        event.preventDefault()
        toggleSidebar()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isMobile, mobileShortcut])

  return (
    <SidebarContext.Provider
      value={{ id, isMobile, open, openMobile, setOpenMobile, toggleSidebar }}
    >
      <Sheet open={openMobile && isMobile} onOpenChange={setOpenMobile}>
        <div {...props} data-slot="sidebar-wrapper" data-desktop-open={open}>
          {children}
        </div>
      </Sheet>
    </SidebarContext.Provider>
  )
}

/** 在桌面渲染侧栏，窄屏时以抽屉展示同一内容，并将 label 用作抽屉标题。 */
export function Sidebar({
  children,
  label,
  className,
  variant = 'inset',
}: {
  children: ReactNode
  label: string
  className?: string
  variant?: 'inset' | 'sidebar'
}) {
  const { id, isMobile, open } = useSidebar()

  if (isMobile) {
    return (
      <SheetContent>
        <SheetTitle className="sr-only">{label}</SheetTitle>
        {children}
      </SheetContent>
    )
  }

  return (
    <aside id={id} hidden={!open} className={className} data-slot="sidebar" data-variant={variant}>
      {children}
    </aside>
  )
}

export function SidebarInset(props: HTMLAttributes<HTMLElement>) {
  return <main data-slot="sidebar-inset" {...props} />
}

/** 切换当前断点对应的侧栏。移动端由对话框组件处理焦点和展开状态。 */
export function SidebarTrigger({ children, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  const { id, isMobile, open, toggleSidebar } = useSidebar()

  return isMobile ? (
    <SheetTrigger asChild>
      <button {...props} type="button">
        {children}
      </button>
    </SheetTrigger>
  ) : (
    <button
      {...props}
      type="button"
      aria-controls={id}
      aria-expanded={open}
      onClick={toggleSidebar}
    >
      {children}
    </button>
  )
}
