import { compute } from './compute'
import type { HashJob, HashResult } from './jobs'

self.onmessage = async (event: MessageEvent<HashJob>) => {
  let result: HashResult

  try {
    result = await compute(event.data)
  } catch {
    result = { type: 'error', code: 'failed' }
  }

  self.postMessage(result)
}
