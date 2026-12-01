import { createToolI18n } from '@sloppy/tools-dev-sdk'
import zhCN from './zh-cn'
import en from './en'

export const { useI18n } = createToolI18n({
  defaultLocale: 'zh-CN',
  messages: { 'zh-CN': zhCN, en },
})

export function controlLabel(key: keyof typeof zhCN) {
  return { 'zh-CN': zhCN[key], en: en[key] }
}
