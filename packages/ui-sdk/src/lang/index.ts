import en from './en'
import zhCN from './zh-cn'

export const messages = { 'zh-CN': zhCN, en } satisfies Record<string, typeof zhCN>
export type UILocale = keyof typeof messages

const locales = Object.keys(messages) as UILocale[]

/** 文档语言先匹配完整标签，再按主语言回退；未匹配时沿用独立控件的英文默认值。 */
export function resolveUILocale(language: string): UILocale {
  const tag = language.toLowerCase()
  const primary = tag.split('-')[0]
  return (
    locales.find(locale => locale.toLowerCase() === tag) ??
    locales.find(locale => locale.toLowerCase().split('-')[0] === primary) ??
    'en'
  )
}
