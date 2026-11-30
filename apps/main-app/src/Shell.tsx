import {
  ChevronRight,
  ChevronsUpDown,
  FolderClosed,
  Globe2,
  Home,
  Layers3,
  PanelLeft,
  Star,
  X,
} from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, Outlet, matchRoutes, useLocation } from 'react-router'
import {
  toolPath,
  useHost,
  type Category,
  type HostAPI,
  type Locale,
  type ToolManifest,
} from '@sloppy/tools-dev-sdk'
import {
  Button,
  Tooltip,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
  SheetClose,
  Sidebar,
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
  ToolIcon,
  useSidebar,
} from '@sloppy/ui-sdk'
import brand from './brand.svg'
import './shell.css'

const copy = {
  'zh-CN': {
    home: '主页',
    tools: '工具集',
    workspace: '工作区',
    navigation: '工具导航',
    path: '面包屑',
    language: '切换语言',
    toggle: '切换侧栏',
    close: '关闭侧栏',
    save: '标星工具',
    unsave: '取消标星',
    missing: '未找到页面',
    skip: '跳至主内容',
  },
  en: {
    home: 'Home',
    tools: 'Tools',
    workspace: 'Workspace',
    navigation: 'Tool navigation',
    path: 'Breadcrumb',
    language: 'Change language',
    toggle: 'Toggle sidebar',
    close: 'Close sidebar',
    save: 'Star tool',
    unsave: 'Unstar tool',
    missing: 'Page not found',
    skip: 'Skip to main content',
  },
}

interface Group {
  /** 从根节点起拼接的分类 ID，同名分类在不同分支中可以分别折叠。 */
  path: string
  category?: Category
  children: Group[]
  tools: ToolManifest[]
}

/** 将每个工具的分类路径合并成侧栏树，工具挂在其路径末端。主页使用单独的导航链接。 */
function groupTools(tools: ToolManifest[]) {
  const root: Group = { path: '', children: [], tools: [] }

  for (const tool of tools) {
    if (tool.id === 'home') continue

    let group = root
    for (const category of tool.category) {
      let child = group.children.find(item => item.category?.id === category.id)
      if (!child) {
        child = { path: group.path + '/' + category.id, category, children: [], tools: [] }
        group.children.push(child)
      }
      group = child
    }

    group.tools.push(tool)
  }

  return root
}

function Brand({ onNavigate }: { onNavigate: () => void }) {
  return (
    <Link to="/" onClick={onNavigate} className="shell-brand" aria-label="Sloppy Toolbox">
      <img className="shell-brand-mark" src={brand} alt="" width="34" height="34" />
      <span>Sloppy Toolbox</span>
    </Link>
  )
}

interface TreeProps {
  group: Group
  locale: Locale
  activeId?: string
  closed: ReadonlySet<string>
  onToggle: (path: string) => void
  onNavigate: () => void
  depth?: number
}

function ToolTree({ group, depth = 0, ...props }: TreeProps) {
  const { locale, activeId, closed, onToggle, onNavigate } = props
  const id = useId()

  return (
    <ul className={depth ? 'shell-tree shell-subtree' : 'shell-tree'}>
      {group.children.map((child, index) => {
        const open = !closed.has(child.path)
        const groupId = id + '-' + index

        return (
          <li key={child.path}>
            <Button
              variant="ghost"
              className="shell-nav-row shell-folder"
              aria-expanded={open}
              aria-controls={groupId}
              onClick={() => onToggle(child.path)}
            >
              {depth === 0 && <FolderClosed size={16} strokeWidth={1.7} aria-hidden="true" />}
              <span>{child.category!.name[locale]}</span>
              <ChevronRight
                className="shell-folder-chevron"
                data-open={open}
                size={13}
                aria-hidden="true"
              />
            </Button>
            <div id={groupId} hidden={!open}>
              <ToolTree group={child} depth={depth + 1} {...props} />
            </div>
          </li>
        )
      })}
      {group.tools.map(tool => (
        <li key={tool.id}>
          <Link
            to={toolPath(tool.id)}
            onClick={onNavigate}
            className="shell-nav-row shell-tool-link"
            aria-current={tool.id === activeId ? 'page' : undefined}
          >
            <ToolIcon name={tool.icon} size={16} />
            <span>{tool.name[locale]}</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

function LanguageSelector({ locale, host }: { locale: Locale; host: HostAPI }) {
  const label = copy[locale].language
  const language = locale === 'en' ? 'English' : '简体中文'

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="shell-locale" aria-label={label + ' · ' + language}>
          <span className="shell-globe">
            <Globe2 size={18} strokeWidth={1.65} aria-hidden="true" />
          </span>
          <span>{language}</span>
          <ChevronsUpDown size={14} className="shell-locale-chevron" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side="top"
        align="start"
        className="shell-locale-menu"
        aria-label={label}
      >
        <DropdownMenuRadioGroup
          value={locale}
          onValueChange={value => host.setLocale(value as Locale)}
        >
          <DropdownMenuRadioItem value="zh-CN">
            <span lang="zh-CN">简体中文</span>
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="en">
            <span lang="en">English</span>
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

interface ShellProps {
  host: HostAPI
  tools: ToolManifest[]
  /** 传入时显示注册清单的加载或错误提示，省略时显示匹配的工具路由。 */
  children?: ReactNode
}

/** 工作台的共享布局，侧栏和工具栏由宿主管理，工具页面渲染在内容区。 */
export default function Shell(props: ShellProps) {
  return (
    <SidebarProvider className="toolbox-shell">
      <ShellLayout {...props} />
    </SidebarProvider>
  )
}

function ShellLayout({ host, tools, children }: ShellProps) {
  const { locale, favorites } = useHost(host)
  const { pathname } = useLocation()
  const t = copy[locale]

  const [, base, activeId, ...segments] = pathname.split('/')
  const home = base !== 'tools'
  const active = home ? undefined : tools.find(tool => tool.id === activeId)
  const current = home ? tools.find(tool => tool.id === 'home') : active
  const page = matchRoutes(
    (current?.pages ?? [])
      .filter(item => item.path)
      .map(item => ({ path: item.path, handle: item })),
    home ? pathname : '/' + segments.join('/'),
  )?.at(-1)?.route.handle

  const tree = useMemo(() => groupTools(tools), [tools])
  const [closed, setClosed] = useState<Set<string>>(() => new Set())
  const { isMobile, setOpenMobile } = useSidebar()
  const viewport = useRef<HTMLDivElement>(null)

  const isFavorite = !!active && favorites.includes(active.id)
  const crumbs = home
    ? [t.home, ...(page ? [page.name[locale]] : [])]
    : active
      ? [
          ...active.category.map(category => category.name[locale]),
          active.name[locale],
          ...(page ? [page.name[locale]] : []),
        ]
      : [tools.length ? t.missing : t.tools]

  useEffect(() => {
    setOpenMobile(false)
    viewport.current?.scrollTo({ top: 0 })

    // 从深链接进入时，展开通往当前工具的祖先分类，保留其他分支的折叠状态。
    if (active?.category.length) {
      setClosed(previous => {
        const next = new Set(previous)
        let path = ''
        for (const category of active.category) {
          path += '/' + category.id
          next.delete(path)
        }

        return next
      })
    }
  }, [pathname, active, setOpenMobile])

  function toggleGroup(path: string) {
    setClosed(current => {
      const next = new Set(current)
      if (next.has(path)) next.delete(path)
      else next.add(path)

      return next
    })
  }

  return (
    <>
      <a className="shell-skip" href="#main-content">
        {t.skip}
      </a>
      <Sidebar className="shell-sidebar" variant="inset" label={t.navigation}>
        <div className="shell-sidebar-content">
          <header className="shell-sidebar-header">
            <Brand onNavigate={() => setOpenMobile(false)} />
            {isMobile && (
              <SheetClose asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="shell-icon-button"
                  aria-label={t.close}
                >
                  <X size={18} aria-hidden="true" />
                </Button>
              </SheetClose>
            )}
          </header>
          <nav className="shell-navigation" aria-label={t.navigation}>
            <Link
              to="/"
              onClick={() => setOpenMobile(false)}
              aria-current={home ? 'page' : undefined}
              className="shell-nav-row shell-home-link"
            >
              <Home size={17} strokeWidth={1.8} aria-hidden="true" />
              {t.home}
            </Link>
            <h2 className="shell-nav-title">{t.tools}</h2>
            <ToolTree
              group={tree}
              locale={locale}
              activeId={active?.id}
              closed={closed}
              onToggle={toggleGroup}
              onNavigate={() => setOpenMobile(false)}
            />
          </nav>
          <footer className="shell-sidebar-footer">
            <LanguageSelector host={host} locale={locale} />
          </footer>
        </div>
      </Sidebar>
      <SidebarInset className="shell-main">
        <header className="shell-toolbar">
          <Tooltip content={t.toggle} side="bottom">
            <SidebarTrigger aria-label={t.toggle} className="shell-icon-button shell-trigger">
              <PanelLeft size={17} strokeWidth={1.7} aria-hidden="true" />
            </SidebarTrigger>
          </Tooltip>
          <span className="shell-toolbar-rule" aria-hidden="true" />
          <nav className="shell-breadcrumb" aria-label={t.path}>
            <ol>
              <li className="shell-breadcrumb-root">
                <Link to="/">
                  <Layers3 size={15} strokeWidth={1.65} aria-hidden="true" />
                  {t.workspace}
                </Link>
                <ChevronRight size={13} aria-hidden="true" />
              </li>
              {crumbs.map((crumb, index) => {
                const last = index === crumbs.length - 1

                return (
                  <li key={index} className={last ? 'shell-crumb-current' : 'shell-crumb-parent'}>
                    <span aria-current={last ? 'page' : undefined}>{crumb}</span>
                    {!last && <ChevronRight size={13} aria-hidden="true" />}
                  </li>
                )
              })}
            </ol>
          </nav>
          {active && (
            <Tooltip content={isFavorite ? t.unsave : t.save} side="bottom">
              <Button
                variant="ghost"
                size="icon"
                className="shell-icon-button shell-star"
                data-active={isFavorite}
                aria-label={isFavorite ? t.unsave : t.save}
                aria-pressed={isFavorite}
                onClick={() => host.toggleFavorite(active.id)}
              >
                <Star
                  size={17}
                  strokeWidth={1.65}
                  fill={isFavorite ? 'currentColor' : 'none'}
                  aria-hidden="true"
                />
              </Button>
            </Tooltip>
          )}
        </header>
        <div className="shell-viewport" id="main-content" tabIndex={-1} ref={viewport}>
          {children ?? <Outlet />}
        </div>
      </SidebarInset>
    </>
  )
}
