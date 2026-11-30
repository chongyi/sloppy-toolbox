import type { Locale } from '@sloppy/tools-dev-sdk'
import en from './en'
import zhCN from './zh-cn'

export const messages = { 'zh-CN': zhCN, en } satisfies Record<Locale, typeof zhCN>
export const defaultLocale: Locale = 'zh-CN'
export const supportedLocales = Object.keys(messages) as Locale[]

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && Object.hasOwn(messages, value)
}
