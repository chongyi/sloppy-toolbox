import { createToolI18n } from '@sloppy/tools-dev-sdk'

export const { useI18n } = createToolI18n({
  defaultLocale: 'zh-CN',
  messages: {
    'zh-CN': {
      title: '示例工具',
      localCount: '本次计数 · {count}',
      addOne: '加一',
      sessionCount: '会话计数 · {count}',
      addToSession: '会话加一',
      resetSession: '重置会话计数',
      details: '查看详情',
      item: '项目 · {id}',
      back: '返回总览',
    },
    en: {
      title: 'Example tool',
      localCount: 'Local count · {count}',
      addOne: 'Add one',
      sessionCount: 'Session count · {count}',
      addToSession: 'Add to session',
      resetSession: 'Reset session count',
      details: 'View details',
      item: 'Item · {id}',
      back: 'Back to overview',
    },
  },
})
