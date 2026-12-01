import {
  ChevronRight,
  ChevronsUpDown,
  FolderClosed,
  Globe2,
  Ellipsis,
  Layers3,
  PanelLeft,
  Star,
} from 'lucide-react'
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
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
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
  Sidebar,
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
  ToolIcon,
} from '@sloppy/ui-sdk'
import { isLocale, messages, supportedLocales } from './lang'
import { hostSession } from './host'
import brand from './brand.svg'
import './shell.css'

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

function Brand() {
  return (
    <Link to="/" className="shell-brand" aria-label="Sloppy Toolbox">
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
  depth?: number
}

function ToolTree({ group, depth = 0, ...props }: TreeProps) {
  const { locale, activeId, closed, onToggle } = props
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

function LanguageSelector({ locale, host, compact = false }: { locale: Locale; host: HostAPI; compact?: boolean }) {
  const label = messages[locale].shell.language
  const language = messages[locale].nativeName

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className={compact ? 'shell-icon-button' : 'shell-locale'} aria-label={label + ' · ' + language}>
          <span className={compact ? undefined : 'shell-globe'}>
            <Globe2 size={18} strokeWidth={1.65} aria-hidden="true" />
          </span>
          {!compact && <>
            <span>{language}</span>
            <ChevronsUpDown size={14} className="shell-locale-chevron" aria-hidden="true" />
          </>}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side={compact ? 'bottom' : 'top'}
        align={compact ? 'end' : 'start'}
        className="shell-locale-menu"
        aria-label={label}
      >
        <DropdownMenuRadioGroup
          value={locale}
          onValueChange={value => {
            if (isLocale(value)) host.setLocale(value)
          }}
        >
          {supportedLocales.map(tag => (
            <DropdownMenuRadioItem key={tag} value={tag}>
              <span lang={tag}>{messages[tag].nativeName}</span>
            </DropdownMenuRadioItem>
          ))}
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
  const { viewport } = props.host
  const mode = useSyncExternalStore(viewport.subscribe, () => viewport.getSnapshot().navigationMode)
  const compact = mode === 'tabbar'
  return (
    <SidebarProvider className="toolbox-shell" data-navigation-mode={mode}
      isMobile={compact} mobileShortcut={false}>
      <ShellLayout {...props} compact={compact} />
    </SidebarProvider>
  )
}

interface NavigationItem {
  id: string
  name: string
  icon: string
}

function Shortcut({ item, activeId, compact }: {
  item: NavigationItem; activeId?: string; compact?: boolean
}) {
  return (
    <Link to={toolPath(item.id)} aria-current={activeId === item.id ? 'page' : undefined}
      className={compact ? 'shell-tab' : 'shell-nav-row'} title={item.name}>
      <ToolIcon name={item.icon} size={compact ? 20 : 17} />
      <span>{item.name}</span>
    </Link>
  )
}

function WindowToolbar({ host, compact, locale, crumbs, current, isFavorite }: {
  host: HostAPI
  compact: boolean
  locale: Locale
  crumbs: string[]
  current?: ToolManifest
  isFavorite: boolean
}) {
  const t = messages[locale].shell
  const headers = hostSession(host).headers
  const header = useSyncExternalStore(headers.subscribe, headers.getSnapshot)
  const actions = header?.actions ?? []
  return (
    <header className="shell-toolbar">
      {!compact && <>
        <Tooltip content={t.toggle} side="bottom">
          <SidebarTrigger aria-label={t.toggle} className="shell-icon-button shell-trigger">
            <PanelLeft size={17} strokeWidth={1.7} aria-hidden="true" />
          </SidebarTrigger>
        </Tooltip>
        <span className="shell-toolbar-rule" aria-hidden="true" />
      </>}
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
            const text = last ? header?.title || crumb : crumb
            return (
              <li key={index} className={last ? 'shell-crumb-current' : 'shell-crumb-parent'}>
                <span aria-current={last ? 'page' : undefined} title={text}>{text}</span>
                {!last && <ChevronRight size={13} aria-hidden="true" />}
              </li>
            )
          })}
        </ol>
      </nav>
      <div className="shell-window-actions">
        {actions.length > 0 && (compact ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="shell-icon-button" aria-label={t.actions}>
                <Ellipsis aria-hidden="true" size={19} />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" aria-label={t.actions}>
              <DropdownMenuGroup>
                {actions.map(action => (
                  <DropdownMenuItem key={action.id} disabled={action.disabled} onSelect={action.onSelect}>
                    {action.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <div className="shell-page-actions" role="group" aria-label={t.actions}>
            {actions.map(action => (
              <Button key={action.id} size="sm" variant="ghost" disabled={action.disabled}
                onClick={action.onSelect}>{action.label}</Button>
            ))}
          </div>
        ))}
        {current && (
          <Tooltip content={isFavorite ? t.unsave : t.save} side="bottom">
            <Button variant="ghost" size="icon" className="shell-icon-button shell-star"
              data-active={isFavorite} aria-label={isFavorite ? t.unsave : t.save}
              aria-pressed={isFavorite} onClick={() => host.toggleFavorite(current.id)}>
              <Star size={17} strokeWidth={1.65} fill={isFavorite ? 'currentColor' : 'none'} aria-hidden="true" />
            </Button>
          </Tooltip>
        )}
        {compact && <LanguageSelector host={host} locale={locale} compact />}
      </div>
    </header>
  )
}

function ShellLayout({ host, tools, children, compact }: ShellProps & { compact: boolean }) {
  const { locale, favorites } = useHost(host)
  const { pathname } = useLocation()
  const t = messages[locale].shell

  const [, base, routeId, ...segments] = pathname.split('/')
  const home = base !== 'tools' || routeId === 'home'
  const activeId = home ? 'home' : routeId
  const current = tools.find(tool => tool.id === activeId)
  const page = matchRoutes(
    (current?.pages ?? [])
      .filter(item => item.path)
      .map(item => ({ path: item.path, handle: item })),
    base !== 'tools' ? pathname : '/' + segments.join('/'),
  )?.at(-1)?.route.handle

  const tree = useMemo(() => groupTools(tools), [tools])
  const [closed, setClosed] = useState<Set<string>>(() => new Set())
  const viewport = useRef<HTMLDivElement>(null)
  const shortcuts = useMemo(() => {
    const byId = new Map(tools.map(tool => [tool.id, tool]))
    const homeItem = { id: 'home', name: t.home, icon: 'home' }
    const starred = favorites.flatMap(id => {
      const tool = byId.get(id)
      return tool && id !== 'home' ? [{ id, name: tool.name[locale], icon: tool.icon }] : []
    })
    return [homeItem, ...starred]
  }, [tools, favorites, locale, t.home])
  const tabFavorites = shortcuts.slice(1, 5)

  const crumbs = home
    ? [t.home, ...(page ? [page.name[locale]] : [])]
    : current
      ? [
          ...current.category.map(category => category.name[locale]),
          current.name[locale],
          ...(page ? [page.name[locale]] : []),
        ]
      : [tools.length ? t.missing : t.tools]

  useLayoutEffect(() => {
    if (viewport.current) return hostSession(host).viewport.observe(viewport.current)
  }, [host])

  useEffect(() => {
    viewport.current?.scrollTo({ top: 0 })
    if (current?.category.length) {
      setClosed(previous => {
        const next = new Set(previous)
        let path = ''
        for (const category of current.category) {
          path += '/' + category.id
          next.delete(path)
        }
        return next
      })
    }
  }, [pathname, current])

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
      <a className="shell-skip" href="#main-content">{t.skip}</a>
      {!compact && (
        <Sidebar className="shell-sidebar" variant="inset" label={t.navigation}>
          <div className="shell-sidebar-content">
            <header className="shell-sidebar-header"><Brand /></header>
            <nav className="shell-navigation" aria-label={t.navigation}>
              <Shortcut item={shortcuts[0]} activeId={activeId} />
              {shortcuts.length > 1 && <section aria-label={t.favorites}>
                <h2 className="shell-nav-title">{t.favorites}</h2>
                <ul className="shell-tree">
                  {shortcuts.slice(1).map(item => (
                    <li key={item.id}><Shortcut item={item} activeId={activeId} /></li>
                  ))}
                </ul>
              </section>}
              <h2 className="shell-nav-title">{t.tools}</h2>
              <ToolTree group={tree} locale={locale} activeId={activeId}
                closed={closed} onToggle={toggleGroup} />
            </nav>
            <footer className="shell-sidebar-footer">
              <LanguageSelector host={host} locale={locale} />
            </footer>
          </div>
        </Sidebar>
      )}
      <SidebarInset className="shell-main">
        <WindowToolbar host={host} locale={locale} compact={compact} current={current}
          crumbs={crumbs} isFavorite={favorites.includes(activeId)} />
        <div className="shell-viewport" id="main-content" tabIndex={-1} ref={viewport}>
          {children ?? <Outlet />}
        </div>
        {compact && <nav className="shell-tabbar" aria-label={t.navigation}>
          <Shortcut item={shortcuts[0]} activeId={activeId} compact />
          {tabFavorites.length > 0 && <div role="group" aria-label={t.favorites}
            className="shell-favorite-tabs" style={{ gridColumn: 'span ' + tabFavorites.length }}>
            {tabFavorites.map(item => <Shortcut key={item.id} item={item} activeId={activeId} compact />)}
          </div>}
        </nav>}
      </SidebarInset>
    </>
  )
}
