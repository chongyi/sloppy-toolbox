import { useEffect, useState } from 'react'

export function useClock(running: boolean, intervalMs = 1000) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (!running) return
    const sample = () => setNow(Date.now())
    sample()
    const timer = window.setInterval(sample, intervalMs)
    return () => window.clearInterval(timer)
  }, [running, intervalMs])
  return now
}
