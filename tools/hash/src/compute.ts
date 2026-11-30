import {
  argon2id,
  argon2Verify,
  bcrypt,
  bcryptVerify,
  md5,
  sha1,
  sha224,
  sha256,
  sha384,
  sha512,
} from 'hash-wasm'

import type { HashJob, HashResult, PasswordAlgorithm } from './jobs'

const digests = {
  MD5: md5,
  'SHA-1': sha1,
  'SHA-224': sha224,
  'SHA-256': sha256,
  'SHA-384': sha384,
  'SHA-512': sha512,
}

const encoder = new TextEncoder()

/** 从哈希串识别算法，并在启动计算前检查其中声明的内存和耗时参数。 */
function verificationAlgorithm(encoded: string): PasswordAlgorithm | 'invalid' | 'cost' {
  const legacy = /^\$2[aby]\$(\d{2})\$[./A-Za-z0-9]{53}$/.exec(encoded)
  if (legacy) {
    const cost = Number(legacy[1])
    if (cost < 4 || cost > 31) return 'invalid'
    return cost > 16 ? 'cost' : 'bcrypt'
  }

  const argon =
    /^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$([A-Za-z0-9+/]+)\$([A-Za-z0-9+/]+)$/.exec(encoded)
  if (!argon) return 'invalid'

  const [memory, iterations, lanes] = argon.slice(1, 4).map(Number)
  if (lanes < 1 || iterations < 1 || memory < 8 * lanes) return 'invalid'

  // 输入串决定验证成本，超出本地预算时页面会单独提示。
  if (memory > 262144 || iterations > 10 || lanes > 16 || encoded.length > 4096) return 'cost'

  try {
    if (atob(argon[4]).length < 8 || atob(argon[5]).length < 4) return 'invalid'
  } catch {
    return 'invalid'
  }

  return 'Argon2id'
}

/** 计算 UTF-8 文本摘要、生成带随机盐的密码哈希，或返回密码验证结果。 */
export async function compute(job: HashJob): Promise<HashResult> {
  if (job.type === 'digest') {
    return { type: 'output', value: await digests[job.algorithm](encoder.encode(job.text)) }
  }

  if (!job.password) return { type: 'error', code: 'empty' }

  const encoded = job.type === 'verify' ? job.encoded.trim() : ''
  const algorithm = job.type === 'verify' ? verificationAlgorithm(encoded) : job.algorithm
  if (algorithm === 'invalid' || algorithm === 'cost') return { type: 'error', code: algorithm }

  const password = encoder.encode(job.password)
  if (algorithm === 'bcrypt' && password.length > 72) {
    return { type: 'error', code: 'bcrypt-length' }
  }

  if (job.type === 'verify') {
    const verify = algorithm === 'Argon2id' ? argon2Verify : bcryptVerify
    return { type: 'verified', matches: await verify({ password, hash: encoded }) }
  }

  const salt = crypto.getRandomValues(new Uint8Array(16))
  const value =
    algorithm === 'Argon2id'
      ? await argon2id({
          password,
          salt,
          iterations: 2,
          parallelism: 1,
          memorySize: 19456,
          hashLength: 32,
          outputType: 'encoded',
        })
      : await bcrypt({ password, salt, costFactor: 12, outputType: 'encoded' })

  return { type: 'output', value }
}
