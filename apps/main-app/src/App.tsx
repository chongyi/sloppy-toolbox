import { Component, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router'
import {
  supportsToolApi, ToolProvider, ToolRouter, useHost, type HostAPI, type ToolPlugin,
} from '@sloppy/tools-dev-sdk'
import { Button } from '@sloppy/ui-sdk'
import Shell from './Shell'
import { createHost, markOpened, scopeHost, store } from './host'
import { importPlugin, readRegistry, type RemoteTool } from './registry'

const messages = {
  'zh-CN': {
    wait: '正在打开…',
    registry: '工具清单加载失败',
    missing: '找不到这个页面',
    load: '工具加载失败',
    incompatible: '此工具需要其他版本的宿主',
    retry: '重试',
    home: '返回主页',
  },
  en: {
    wait: 'Opening…',
    registry: 'Could not load the tool registry',
    missing: 'Page not found',
    load: 'Could not open this tool',
    incompatible: 'This tool requires a different host version',
    retry: 'Retry',
    home: 'Back to home',
  },
}

type StatusKind = 'wait' | 'registry' | 'missing' | 'load' | 'incompatible'

function Status({ host, kind, retry }: { host: HostAPI; kind: StatusKind; retry?: () => void }) {
  const t = messages[useHost(host).locale]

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
  const [plugin, setPlugin] = useState<ToolPlugin>()
  const [failed, setFailed] = useState(false)
  const scopedHost = useMemo(() => scopeHost(host, tool), [host, tool])
  const location = useLocation()
  const { '*': page = '' } = useParams()
  const navigate = useNavigate()

  useEffect(() => {
    if (!supportsToolApi(tool.apiVersion)) return

    // 远程模块可能在用户离开后才返回，只有当前挂载的工具可以激活它。
    let active = true
    let cleanup: void | (() => void)

    Promise.resolve()
      .then(() => importPlugin(tool))
      .then(loaded => {
        if (!active) return

        cleanup = loaded.activate?.(scopedHost)
        setPlugin(loaded)
      })
      .catch(() => {
        if (active) setFailed(true)
      })

    return () => {
      active = false
      cleanup?.()
    }
  }, [tool, scopedHost])

  if (!supportsToolApi(tool.apiVersion)) {
    return <Status host={host} kind="incompatible" retry={retry} />
  }
  if (failed) return <Status host={host} kind="load" retry={retry} />
  if (!plugin) return <Status host={host} kind="wait" />

  if (tool.apiVersion === 1) {
    if (!plugin.pages || !Object.hasOwn(plugin.pages, page)) return <Status host={host} kind="missing" />
    const Page = plugin.pages[page]
    return (
      <ToolProvider host={scopedHost}>
        <Page key={page} host={scopedHost} />
        <Opened id={tool.id} />
      </ToolProvider>
    )
  }

  return (
    <ToolProvider host={scopedHost}>
      <ToolRouter
        plugin={plugin}
        host={scopedHost}
        basename={basename}
        location={location}
        go={navigate}
        notFound={<Status host={host} kind="missing" />}
        matched={<Opened id={tool.id} />}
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
  const { id, '*': page = '' } = useParams()
  const tool = tools.find(item => item.id === (id ?? 'home'))
  if (!tool || (tool.apiVersion === 1 && !tool.pages?.some(item => item.path === page))) {
    return <Status host={host} kind="missing" />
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

  // 插件持有稳定的宿主对象，调用 navigate 时仍使用当前路由的导航函数。
  const navigateRef = useRef(navigate)
  navigateRef.current = navigate
  const host = useMemo(() => createHost((path, options) => navigateRef.current(path, options)), [])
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
    <Routes>
      <Route
        element={
          <Shell host={host} tools={tools}>
            {status === 'ready' ? undefined : (
              <Status host={host} kind={status} retry={status === 'registry' ? retry : undefined} />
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
  )
}
