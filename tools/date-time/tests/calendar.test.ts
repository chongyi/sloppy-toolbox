import assert from 'node:assert/strict'
import test from 'node:test'
import { LocalDate } from '@js-joda/core'
import {
  CalendarError, dayInfo, gridDayInfo, lunarDate, lunarMonths, MAX_DATE, MIN_DATE,
  parseCalendarDate, rangeStats, shiftDate, today,
} from '../src/calendar/core'

const date = (value: string) => LocalDate.parse(value)
const fails = (code: CalendarError['code']) => (error: unknown) => error instanceof CalendarError && error.code === code

test('typed dates distinguish calendar prefixes, current lunar years, and full or partial dates', () => {
  const current = date('2025-01-10') // still in lunar year 2024
  for (const text of ['2026-12-01', '2026/12/1', '2026年12月1日', '公历二〇二六年十二月一日']) {
    assert.equal(parseCalendarDate(text, current).toString(), '2026-12-01')
  }
  assert.equal(parseCalendarDate('12/1', current).toString(), '2025-12-01')
  assert.equal(parseCalendarDate('八月十五', current).toString(), '2024-09-17')
  assert.equal(parseCalendarDate('农历8/15', current).toString(), '2024-09-17')
  assert.equal(parseCalendarDate('公历八月十五', current).toString(), '2025-08-15')
  assert.equal(parseCalendarDate('正月初一', current).toString(), '2024-02-10')
  assert.equal(parseCalendarDate('农历2025年闰六月初一', current).toString(), '2025-07-25')
  assert.equal(parseCalendarDate('農曆2025年閏6月1日', current).toString(), '2025-07-25')
  for (const text of ['12/1/2026', '2025/12-01', '2025年2月29日', '2025/1/1text', '12月']) {
    assert.throws(() => parseCalendarDate(text, current), fails('invalid-date'))
  }
  assert.throws(() => parseCalendarDate('2101-01-01', current), fails('out-of-range'))
})

test('lunar conversion verifies leap month identity, actual month lengths, and both range edges', () => {
  const year = lunarMonths(2025, 'zh-CN')
  const regular = year.find(m => m.month === 6)!
  const leap = year.find(m => m.month === -6)!
  assert.equal(regular.label, '六月')
  assert.equal(leap.label, '闰六月')
  assert.equal(lunarDate(2025, 6, 1).toString(), '2025-06-25')
  assert.equal(lunarDate(2025, -6, 1).toString(), '2025-07-25')
  assert.throws(() => lunarDate(2024, -6, 1), fails('invalid-leap-month'))
  assert.throws(() => lunarDate(2025, -6, leap.days + 1), fails('invalid-lunar-day'))
  for (const edge of [MIN_DATE, MAX_DATE]) {
    const { lunarYear: y, lunarMonth: m, lunarDay: d } = dayInfo(edge, 'zh-CN')
    const months = lunarMonths(y, 'en')
    assert.ok(lunarDate(y, m, d).equals(edge))
    if (edge === MIN_DATE) {
      assert.equal(months[0].minDay, d)
      assert.throws(() => lunarDate(y, m, d - 1), fails('out-of-range'))
    } else {
      assert.equal(months.at(-1)!.maxDay, d)
      assert.throws(() => lunarDate(y, m, d + 1), fails('out-of-range'))
    }
  }
})

test('solar seasons change on the four starts; zodiac follows lunar new year and civil Hijri uses its arithmetic epoch', () => {
  const spring = dayInfo(date('2024-02-04'), 'zh-CN')
  // Hong Kong Observatory Gregorian-lunar tables for 2024 and 2025.
  assert.equal(spring.solarTerm, '立春')
  assert.equal(spring.termToday, true)
  assert.equal(spring.yearCycle, '癸卯')
  assert.equal(spring.monthCycle, '丙寅')
  assert.equal(spring.zodiac, '兔')
  assert.equal(spring.season, '春季')
  assert.equal(gridDayInfo(date('2024-02-05'), 'zh-CN').termToday, false)
  assert.equal(dayInfo(date('2024-02-10'), 'zh-CN').yearCycle, '甲辰')
  assert.equal(dayInfo(date('2025-07-25'), 'zh-CN').dayCycle, '乙未')
  assert.equal(dayInfo(date('2025-07-25'), 'en').zodiac, 'Snake')
  assert.equal(gridDayInfo(date('2025-07-25'), 'en').lunarShort, 'Leap M6')
  assert.equal(dayInfo(date('2024-03-11'), 'en').hijri, '1 Ramadan 1445 AH')
  for (const [day, season] of [['2024-02-03', 'Winter'], ['2024-05-05', 'Summer'], ['2024-08-07', 'Autumn'], ['2024-11-07', 'Winter']]) {
    assert.equal(dayInfo(date(day), 'en').season, season)
  }
})

test('today and relative offsets operate on civil days including DST, leap days and month ends', () => {
  const now = Date.parse('2026-12-01T00:45:00Z')
  assert.equal(today('America/New_York', now).toString(), '2026-11-30')
  assert.equal(today('Asia/Shanghai', now).toString(), '2026-12-01')
  assert.equal(shiftDate(date('2024-03-09'), 2, 'days').toString(), '2024-03-11')
  assert.equal(shiftDate(date('2024-01-31'), 1, 'months').toString(), '2024-02-29')
  assert.equal(shiftDate(date('2024-02-29'), 1, 'years').toString(), '2025-02-28')
  assert.equal(shiftDate(date('2025-03-31'), -1, 'months').toString(), '2025-02-28')
  assert.throws(() => shiftDate(MIN_DATE, -1, 'days'), fails('out-of-range'))
  assert.throws(() => shiftDate(MAX_DATE, 1e12, 'weeks'), fails('out-of-range'))
  assert.throws(() => shiftDate(MIN_DATE, 1.5, 'days'), fails('invalid-offset'))
})

test('the near-midnight new moon in 2057 follows the HKO month start in every conversion', () => {
  const months = lunarMonths(2057, 'zh-CN')
  assert.equal(months.find(m => m.month === 8)!.maxDay, 29)
  assert.equal(months.find(m => m.month === 9)!.maxDay, 30)
  const reference = date('2057-10-01')
  assert.throws(() => parseCalendarDate('八月三十', reference), fails('invalid-lunar-day'))
  assert.equal(parseCalendarDate('九月三十', reference).toString(), '2057-10-27')
  const boundaries = [
    ['2057-09-27', 8, 29, '廿九'], ['2057-09-28', 9, 1, '九月'],
    ['2057-10-27', 9, 30, '三十'], ['2057-10-28', 10, 1, '十月'],
  ] as const
  for (const [iso, month, day, short] of boundaries) {
    const civil = date(iso)
    const info = dayInfo(civil, 'zh-CN')
    assert.equal(info.lunarMonth, month)
    assert.equal(info.lunarDay, day)
    assert.equal(gridDayInfo(civil, 'zh-CN').lunarShort, short)
    assert.ok(parseCalendarDate(info.lunarDate, reference).equals(civil))
    assert.ok(lunarDate(2057, month, day).equals(civil))
  }
})

test('the HKO 1979 calendar dates Major Cold to January 21 for both the grid and daily details', () => {
  for (const [iso, term, begins] of [
    ['1979-01-19', '小寒', false], ['1979-01-20', '小寒', false],
    ['1979-01-21', '大寒', true], ['1979-01-22', '大寒', false],
  ] as const) {
    const civil = date(iso)
    for (const value of [dayInfo(civil, 'zh-CN'), gridDayInfo(civil, 'zh-CN')]) {
      assert.equal(value.solarTerm, term)
      assert.equal(value.termToday, begins)
    }
  }
  assert.equal(gridDayInfo(date('1979-01-21'), 'en').solarTerm, 'Major Cold')
})

test('inclusive ranges decompose by anchored calendar months and count distinct weekends', () => {
  const saturday = date('2024-03-02')
  const sunday = saturday.plusDays(1)
  const same = rangeStats(sunday, sunday)
  assert.equal(same.elapsedDays, 0)
  assert.equal(same.inclusiveDays, 1)
  assert.equal(same.weekends, 1)
  assert.equal(same.weekendCount, 1)
  assert.equal(rangeStats(saturday, sunday).weekendCount, 1)
  // From Sunday to the following Saturday touches two distinct weekends.
  const mixed = rangeStats(sunday.plusDays(6), sunday)
  assert.ok(mixed.start.equals(sunday))
  assert.equal(mixed.weeks, 1)
  assert.equal(mixed.weekDaysRemainder, 0)
  assert.equal(mixed.weekdays, 5)
  assert.equal(mixed.weekends, 2)
  assert.equal(mixed.weekendCount, 2)
  assert.equal(rangeStats(sunday.plusDays(1), sunday.plusDays(5)).weekendCount, 0)
  const month = rangeStats(date('2024-01-31'), date('2024-02-28'))
  assert.equal(month.months, 1)
  assert.equal(month.monthDaysRemainder, 0)
  const all = rangeStats(MAX_DATE, MIN_DATE)
  assert.equal(all.months, 2400)
  assert.equal(all.monthDaysRemainder, 0)
  assert.equal(all.weeks * 7 + all.weekDaysRemainder, all.inclusiveDays)
  assert.equal(all.weekdays + all.weekends, all.inclusiveDays)
})
