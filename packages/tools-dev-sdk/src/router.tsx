import { useCallback, useMemo, type ComponentType, type ReactNode } from 'react'
import {
  createPath, Link as RouterLink, NavLink as RouterNavLink, Outlet, Router,
  matchRoutes, renderMatches, useLocation, useNavigate as useRouterNavigate,
  UNSAFE_LocationContext, UNSAFE_RouteContext,
  type LinkProps, type Location, type NavLinkProps, type NavigateOptions,
  type Navigator, type RouteObject, type To,
} from 'react-router'
import type { ToolHostAPI, ToolPageProps, ToolPlugin } from './index'

export { Outlet, useLocation }
export { useParams, useSearchParams } from 'react-router'

/** 相对于工具挂载点的路由。无 path 的组件可用 Outlet 为子页面提供布局。 */
export type ToolRoute = {
  Component?: ComponentType<ToolPageProps>
  caseSensitive?: boolean
} & (
  | { index: true; path?: never; children?: never }
  | { index?: false; path?: string; children?: ToolRoute[] }
)

function localDestination(to: To) {
  const path = typeof to === 'string' ? to : to.pathname ?? ''
  if (/^([a-z][a-z0-9+.-]*:|\/\/)/i.test(path.trimStart()) || path.split(/[?#]/, 1)[0].includes('\\')) {
    throw new Error('A tool route must be a local path')
  }
  return to
}

/** "/" 表示当前工具的入口。链接保留浏览器的新标签页和修饰键交互。 */
export function Link({ to, ...props }: LinkProps) {
  return <RouterLink {...props} to={localDestination(to)} />
}

/** 基于当前工具路径提供激活状态和 aria-current。 */
export function NavLink({ to, ...props }: NavLinkProps) {
  return <RouterNavLink {...props} to={localDestination(to)} />
}

/** 默认按路由层级解析相对路径。数字参数前进或后退相应的浏览器历史条目。 */
export function useNavigate() {
  const navigate = useRouterNavigate()
  return useCallback((to: To | number, options?: NavigateOptions) => {
    if (typeof to === 'number') return navigate(to)
    return navigate(localDestination(to), options)
  }, [navigate])
}

function asRoutes(routes: ToolRoute[], host: ToolHostAPI): RouteObject[] {
  return routes.map(({ Component, caseSensitive, ...route }) => {
    const element = Component ? <Component host={host} /> : undefined
    if (route.index) return { index: true, element }
    return { path: route.path, caseSensitive, element, children: route.children && asRoutes(route.children, host) }
  })
}

function PluginPages({ routes, matched, notFound, routeOutlet }: {
  routes: RouteObject[]; matched: ReactNode; notFound: ReactNode; routeOutlet?: ReactNode
}) {
  const location = useLocation()
  const matches = matchRoutes(routes, location)
  const leaf = matches?.at(-1)
  if (!matches || !leaf?.route.element) return <>{notFound}{routeOutlet}</>
  // 插入叶路由的上下文中，使宿主挂出的弹窗内容仍能读取当前参数与相对导航。
  if (routeOutlet) matches[matches.length - 1] = {
    ...leaf, route: { ...leaf.route, element: <>{leaf.route.element}{routeOutlet}</> },
  }
  return <>{renderMatches(matches)}{matched}</>
}

interface ToolRouterProps {
  plugin: ToolPlugin
  host: ToolHostAPI
  basename: string
  location: Location
  go(delta: number): void
  notFound: ReactNode
  matched: ReactNode
  routeOutlet?: ReactNode
}

const emptyParent = { matches: [], outlet: null, isDataRoute: false }

/** 在宿主 history 上挂载插件的声明式 Router，同时隔离路径、参数和父级匹配。 */
export function ToolRouter({ plugin, host, basename, location, go, notFound, matched, routeOutlet }: ToolRouterProps) {
  const routes = useMemo(() => plugin.routes
    ? asRoutes(plugin.routes, host)
    : Object.entries(plugin.pages ?? {}).map(([path, Page]) => ({
        path, caseSensitive: true, element: <Page key={path} host={host} />,
      })), [plugin, host])
  const navigator = useMemo<Navigator>(() => {
    function href(to: To) {
      const url = new URL(typeof to === 'string' ? to : createPath(to), window.location.origin)
      const outside = basename === '/'
        ? /^\/tools(?:\/|$)/.test(url.pathname)
        : url.pathname !== basename && !url.pathname.startsWith(basename + '/')
      if (url.origin !== window.location.origin || outside) throw new Error('Navigation outside the tool mount')
      return url.pathname + url.search + url.hash
    }
    return {
      createHref: href,
      go,
      push: (to, state) => host.navigate(href(to), { state }),
      replace: (to, state) => host.navigate(href(to), { state, replace: true }),
    }
  }, [basename, go, host])

  // Router 本身不监听 history。清除这两个 v7 上下文，让它从本工具的挂载点开始匹配。
  return (
    <UNSAFE_LocationContext.Provider value={null!}>
      <UNSAFE_RouteContext.Provider value={emptyParent}>
        <Router basename={basename} location={location} navigator={navigator}>
          <PluginPages routes={routes} notFound={notFound} matched={matched} routeOutlet={routeOutlet} />
        </Router>
      </UNSAFE_RouteContext.Provider>
    </UNSAFE_LocationContext.Provider>
  )
}
