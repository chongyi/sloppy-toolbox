import { createToolI18n } from '@sloppy/tools-dev-sdk'
import en from './en'
import zhCN from './zh-cn'

export const { useI18n } = createToolI18n({
  defaultLocale: 'zh-CN',
  messages: { 'zh-CN': zhCN, en },
})

export const managerTitle = { 'zh-CN': zhCN.manage, en: en.manage }
