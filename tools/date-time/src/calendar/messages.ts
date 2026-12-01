import { createToolI18n } from '@sloppy/tools-dev-sdk'

export const { useI18n } = createToolI18n({
  defaultLocale: 'zh-CN',
  messages: {
    'zh-CN': {
      calendar: '万年历', previousYear: '上一年', nextYear: '下一年', previousMonth: '上个月', nextMonth: '下个月',
      previousDay: '上一天', nextDay: '下一天', today: '回到今日',
      overview: '当日概览', lunar: '农历', cycles: '年 · 月 · 日干支', zodiac: '生肖',
      season: '季节', term: '当前节气', termToday: '今日交节', hijri: '伊斯兰民用历（算术）',
      instructions: '右键或长按日期可相对跳转、选择范围。',
      selecting: '按住并拖动选择连续日期，也可用 Shift 和方向键扩选。',
      rangeActions: '选区操作', length: '区间长度', weekends: '周末统计',
      inclusive: '选中天数（含首尾）', distance: '首尾日期差', weeks: '按周', months: '按月',
      weekendDays: '周末天数', weekendCount: '涉及的周末',
    },
    en: {
      calendar: 'Calendar', previousYear: 'Previous year', nextYear: 'Next year', previousMonth: 'Previous month', nextMonth: 'Next month',
      previousDay: 'Previous day', nextDay: 'Next day', today: 'Back to today',
      overview: 'Day overview', lunar: 'Chinese lunar date', cycles: 'Year · month · day cycles', zodiac: 'Zodiac',
      season: 'Season', term: 'Current solar term', termToday: 'Solar term begins today', hijri: 'Islamic civil calendar (arithmetic)',
      instructions: 'Right-click or long-press a date to jump or select a range.',
      selecting: 'Drag to select consecutive dates, or extend the range with Shift and the arrow keys.',
      rangeActions: 'Range actions', length: 'Range length', weekends: 'Weekend count',
      inclusive: 'Selected days (inclusive)', distance: 'Days between dates', weeks: 'In weeks', months: 'In months',
      weekendDays: 'Weekend days', weekendCount: 'Weekends covered',
    },
  },
})
