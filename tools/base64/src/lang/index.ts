import { createToolI18n } from '@sloppy/tools-dev-sdk'
import zhCN from './zh-CN'
import en from './en'

export const { useI18n } = createToolI18n({
  defaultLocale: 'zh-CN',
  messages: { 'zh-CN': zhCN, en },
})
