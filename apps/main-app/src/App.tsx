import { Component, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router'
import {
  supportsToolApi,
  ToolProvider,
  ToolRouter,
  useHost,
  type HostAPI,
  type ToolHostAPI,
  type ToolPlugin,
} from '@sloppy/tools-dev-sdk'
import { Button } from '@sloppy/ui-sdk'
import Shell from './Shell'
import { messages } from './lang'
import { createHost, hostSession, markOpened, scopeHost, store } from './host'
import { importPlugin, readRegistry, type RemoteTool } from './registry'
import { FeedbackRoot, ToolFeedbackOutlet, useFeedbackStore } from './Feedback'
import { FeedbackStore, type FeedbackScope } from './FeedbackStore'

type StatusKind = 'wait' | 'registry' | 'missing' | 'load' | 'incompatible'

function Status({ host, kind, retry }: { host: HostAPI; kind: StatusKind; retry?: () => void }) {
  const t = messages[useHost(host).locale].status

  return (
    <div className="host-status" role={kind === 'wait' ? 'status' : 'alert'}>
      <p>{t[kind]}</p>
      {retry && <Button onClick={retry}>{t.retry}</Button>}
      {kind === 'missing' && <Button onClick={() => host.navigate('/')}>{t.home}</Button>}
    </div>
  )
}

/** 插件页面渲染抛错时，只替换工具内容，让侧栏和导航仍可使用。 */
class RenderBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

/** 与页面一起挂载，使最近使用记录只包含实际显示过的工具。 */
function Opened({ id }: { id: string }) {
  useEffect(() => {
    markOpened(id)
  }, [id])

  return null
}

/** 管理插件的激活与清理，同一工具内切换子页时复用已激活的插件。 */
function ActiveTool({
  tool,
  basename,
  host,
  retry,
}: {
  tool: RemoteTool
  basename: string
  host: HostAPI
  retry: () => void
}) {
  const [activation, setActivation] = useState<{
    plugin: ToolPlugin
    host: ToolHostAPI
    scope: FeedbackScope
  }>()
  const [failed, setFailed] = useState(false)
  const feedback = useFeedbackStore()
  const location = useLocation()
  const navigate = useNavigate()
  const header = useMemo(() => hostSession(host).headers.createScope(), [host, location.pathname])
  const currentHeader = useRef(header)

  useLayoutEffect(() => {
    currentHeader.current = header
    header.mount()
    return header.dispose
  }, [header])

  useEffect(() => {
    // 远程模块可能在用户离开后才返回，只有当前挂载的工具可以激活它。
    let active = true
    let cleanup: void | (() => void)
    const scope = feedback.createScope()

    Promise.resolve()
      .then(() => importPlugin(tool))
      .then(loaded => {
        if (!active) return

        const scopedHost = scopeHost(host, tool, scope.ui, currentHeader.current.api)
        cleanup = loaded.activate?.(scopedHost)
        setActivation({ plugin: loaded, host: scopedHost, scope })
      })
      .catch(() => {
        scope.dispose()
        if (active) {
          currentHeader.current.dispose()
          setFailed(true)
        }
      })

    return () => {
      active = false
      scope.dispose()
      cleanup?.()
    }
  }, [tool, host, feedback])

  const pageHost = useMemo(() => activation && (
    activation.host.windowHeader === header.api
      ? activation.host
      : { ...activation.host, windowHeader: header.api }
  ), [activation, header])
  if (failed) return <Status host={host} kind="load" retry={retry} />
  if (!activation || !pageHost) return <Status host={host} kind="wait" />
  const { plugin, scope } = activation

  return (
    <ToolProvider host={pageHost}>
      <ToolRouter
        plugin={plugin}
        host={pageHost}
        basename={basename}
        location={location}
        go={navigate}
        notFound={<Status host={host} kind="missing" />}
        matched={<Opened id={tool.id} />}
        routeOutlet={<ToolFeedbackOutlet scope={scope} />}
      />
    </ToolProvider>
  )
}

function ToolRoute({
  host,
  tools,
  attempt,
  retry,
}: {
  host: HostAPI
  tools: RemoteTool[]
  attempt: number
  retry: () => void
}) {
  const { id } = useParams()
  const tool = tools.find(item => item.id === (id ?? 'home'))
  if (!tool) return <Status host={host} kind="missing" />
  if (!supportsToolApi(tool.apiVersion)) {
    return <Status host={host} kind="incompatible" retry={retry} />
  }

  // 切换工具、升级版本或重试时重新挂载边界，清除上次的渲染错误。
  return (
    <RenderBoundary
      key={tool.id + tool.version + attempt}
      fallback={<Status host={host} kind="load" retry={retry} />}
    >
      <ActiveTool tool={tool} basename={id ? '/tools/' + id : '/'} host={host} retry={retry} />
    </RenderBoundary>
  )
}

/** 加载注册清单，并根据当前路由在工作台中展示工具或加载状态。 */
export default function App() {
  const navigate = useNavigate()
  const location = useLocation()

  // 插件持有稳定的宿主对象，调用 navigate 时仍使用当前路由的导航函数。
  const navigateRef = useRef(navigate)
  navigateRef.current = navigate
  const [feedback] = useState(() => new FeedbackStore())
  // A route change can reuse the active plugin, but each menu belongs to its opening page.
  useLayoutEffect(() => () => feedback.cancelMenu(), [feedback, location.key])
  const [scope] = useState(() => feedback.createScope())
  const host = useMemo(
    () => createHost((path, options) => navigateRef.current(path, options), scope.ui),
    [scope],
  )
  const { locale } = useHost(host)

  const [tools, setTools] = useState<RemoteTool[]>([])
  const [status, setStatus] = useState<'ready' | 'wait' | 'registry'>('wait')
  const [attempt, setAttempt] = useState(0)
  const retry = useCallback(() => setAttempt(n => n + 1), [])

  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])

  useEffect(() => {
    const request = new AbortController()
    setStatus('wait')

    readRegistry(request.signal)
      .then(items => {
        if (request.signal.aborted) return

        store.setState({ tools: items })
        setTools(items)
        setStatus('ready')
      })
      .catch(() => {
        if (!request.signal.aborted) setStatus('registry')
      })

    return () => request.abort()
  }, [attempt])

  const route = <ToolRoute host={host} tools={tools} attempt={attempt} retry={retry} />
  const playground = import.meta.env.VITE_PLAYGROUND_TOOL

  return (
    <FeedbackRoot store={feedback} scope={scope} locale={locale}>
      <Routes>
        <Route
          element={
            <Shell host={host} tools={tools}>
              {status === 'ready' ? undefined : (
                <Status
                  host={host}
                  kind={status}
                  retry={status === 'registry' ? retry : undefined}
                />
              )}
            </Shell>
          }
        >
          <Route
            index
            element={
              playground && playground !== 'home' ? (
                <Navigate replace to={'/tools/' + playground} />
              ) : (
                route
              )
            }
          />
          <Route path="tools/:id/*" element={route} />
          <Route path="*" element={route} />
        </Route>
      </Routes>
    </FeedbackRoot>
  )
}
