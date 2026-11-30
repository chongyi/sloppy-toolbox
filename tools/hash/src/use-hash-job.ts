import { useCallback, useEffect, useRef, useState } from 'react'

import HashWorker from './hash.worker?worker&inline'
import type { HashJob, HashResult } from './jobs'

/** 每次计算使用独立的 Worker。取消任务、开始新任务或卸载页面时都会终止之前的计算。 */
export function useHashJob() {
  const active = useRef<Worker | null>(null)
  const [result, setResult] = useState<HashResult | null>(null)
  const [pending, setPending] = useState(false)

  useEffect(() => () => active.current?.terminate(), [])

  const clear = useCallback(() => {
    active.current?.terminate()
    active.current = null
    setPending(false)
    setResult(null)
  }, [])

  function run(job: HashJob) {
    clear()

    try {
      const worker = new HashWorker()
      active.current = worker
      setPending(true)

      function finish(value: HashResult) {
        // 已终止的 Worker 可能留下排队中的消息，只有当前任务可以更新结果。
        if (active.current !== worker) return

        clear()
        setResult(value)
      }

      worker.onmessage = (event: MessageEvent<HashResult>) => finish(event.data)
      worker.onerror = () => finish({ type: 'error', code: 'failed' })
      worker.postMessage(job)
    } catch {
      clear()
      setResult({ type: 'error', code: 'failed' })
    }
  }

  return { run, clear, result, pending }
}
