export const algorithms = ['MD5', 'SHA-1', 'SHA-224', 'SHA-256', 'SHA-384', 'SHA-512'] as const

export type Algorithm = (typeof algorithms)[number]
export type PasswordAlgorithm = 'Argon2id' | 'bcrypt'

/** 页面发给 Worker 的任务。验证时由哈希串决定算法和计算参数。 */
export type HashJob =
  | { type: 'digest'; algorithm: Algorithm; text: string }
  | { type: 'generate'; algorithm: PasswordAlgorithm; password: string }
  | { type: 'verify'; password: string; encoded: string }

export type HashResult =
  | { type: 'output'; value: string }
  | { type: 'verified'; matches: boolean }
  | { type: 'error'; code: 'invalid' | 'cost' | 'bcrypt-length' | 'empty' | 'failed' }
