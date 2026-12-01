import { LocalDate } from '@js-joda/core'
import { LunarDay, LunarMonth, LunarYear, SolarDay, type SixtyCycle } from 'tyme4ts'
import { getSystemZone, zoneTime } from '../time'

export const MIN_DATE = LocalDate.of(1901, 1, 1)
export const MAX_DATE = LocalDate.of(2100, 12, 31)
export type ShiftUnit = 'days' | 'weeks' | 'months' | 'years'
export type CalendarErrorCode = 'invalid-date' | 'out-of-range' | 'invalid-lunar' | 'invalid-offset'
  | 'invalid-leap-month' | 'invalid-lunar-day'

export class CalendarError extends Error {
  constructor(readonly code: CalendarErrorCode) {
    super(code)
  }
}

export function inRange(day: LocalDate): boolean {
  return !day.isBefore(MIN_DATE) && !day.isAfter(MAX_DATE)
}

function checked(day: LocalDate): LocalDate {
  if (!inRange(day)) throw new CalendarError('out-of-range')
  return day
}

export function today(zone = getSystemZone(), ms = Date.now()): LocalDate {
  return LocalDate.parse(zoneTime(ms, zone).date)
}

function toDate(day: SolarDay): LocalDate {
  return LocalDate.of(day.getYear(), day.getMonth(), day.getDay())
}

function toSolar(day: LocalDate): SolarDay {
  checked(day)
  return SolarDay.fromYmd(day.year(), day.monthValue(), day.dayOfMonth())
}

export const MIN_LUNAR_YEAR = toSolar(MIN_DATE).getLunarDay().getYear()
export const MAX_LUNAR_YEAR = toSolar(MAX_DATE).getLunarDay().getYear()

function validLunarYear(year: number): LunarYear {
  if (!Number.isInteger(year)) throw new CalendarError('invalid-lunar')
  if (year < MIN_LUNAR_YEAR || year > MAX_LUNAR_YEAR) throw new CalendarError('out-of-range')
  return LunarYear.fromYear(year)
}

// The HKO civil calendar places the near-midnight new moon one day earlier than Tyme.
const ninthMonth2057 = LocalDate.of(2057, 9, 28)
const tenthMonth2057 = LocalDate.of(2057, 10, 28)
function lunarMonthSpan(month: LunarMonth) {
  if (month.getYear() === 2057 && month.getMonthValue() === 9) {
    return { start: ninthMonth2057, days: tenthMonth2057.toEpochDay() - ninthMonth2057.toEpochDay() }
  }
  const start = toDate(month.getFirstDay().getSolarDay())
  const days = month.getYear() === 2057 && month.getMonthValue() === 8
    ? ninthMonth2057.toEpochDay() - start.toEpochDay() : month.getDayCount()
  return { start, days }
}

function lunarFields(date: LocalDate, solar: SolarDay) {
  if (!date.isBefore(ninthMonth2057) && date.isBefore(tenthMonth2057)) {
    return { month: LunarMonth.fromYm(2057, 9), day: date.toEpochDay() - ninthMonth2057.toEpochDay() + 1 }
  }
  const lunar = solar.getLunarDay()
  return { month: lunar.getLunarMonth(), day: lunar.getDay() }
}

export function lunarDate(year: number, month: number, day: number): LocalDate {
  const lunarYear = validLunarYear(year)
  if (!Number.isInteger(month) || month === 0 || Math.abs(month) > 12) throw new CalendarError('invalid-lunar')
  if (month < 0 && -month !== lunarYear.getLeapMonth()) throw new CalendarError('invalid-leap-month')
  const { start, days } = lunarMonthSpan(LunarMonth.fromYm(year, month))
  if (!Number.isInteger(day) || day < 1 || day > days) throw new CalendarError('invalid-lunar-day')
  return checked(start.plusDays(day - 1))
}

const isChinese = (locale: string) => locale.toLowerCase().startsWith('zh')

function lunarMonthLabel(month: LunarMonth, chinese: boolean): string {
  if (chinese) return month.getName()
  return `${month.isLeap() ? 'Leap month' : 'Month'} ${month.getMonth()}`
}

export function lunarMonths(year: number, locale: string) {
  return validLunarYear(year).getMonths().flatMap(month => {
    const { start, days } = lunarMonthSpan(month)
    const first = start.toEpochDay()
    const minDay = Math.max(1, MIN_DATE.toEpochDay() - first + 1)
    const maxDay = Math.min(days, MAX_DATE.toEpochDay() - first + 1)
    return minDay <= maxDay
      ? [{ month: month.getMonthValue(), label: lunarMonthLabel(month, isChinese(locale)), days, minDay, maxDay }]
      : []
  })
}

const stems = ['Jia', 'Yi', 'Bing', 'Ding', 'Wu', 'Ji', 'Geng', 'Xin', 'Ren', 'Gui']
const branches = ['Zi', 'Chou', 'Yin', 'Mao', 'Chen', 'Si', 'Wu', 'Wei', 'Shen', 'You', 'Xu', 'Hai']
const animals = ['Rat', 'Ox', 'Tiger', 'Rabbit', 'Dragon', 'Snake', 'Horse', 'Goat', 'Monkey', 'Rooster', 'Dog', 'Pig']
const terms = [
  'Winter Solstice', 'Minor Cold', 'Major Cold', 'Start of Spring', 'Rain Water', 'Awakening of Insects',
  'Spring Equinox', 'Pure Brightness', 'Grain Rain', 'Start of Summer', 'Grain Buds', 'Grain in Ear',
  'Summer Solstice', 'Minor Heat', 'Major Heat', 'Start of Autumn', 'End of Heat', 'White Dew',
  'Autumn Equinox', 'Cold Dew', 'Frost Descent', 'Start of Winter', 'Minor Snow', 'Major Snow',
]
const hijriMonths = ['Muharram', 'Safar', 'Rabi I', 'Rabi II', 'Jumada I', 'Jumada II',
  'Rajab', 'Shaʻban', 'Ramadan', 'Shawwal', 'Dhu al-Qiʻdah', 'Dhu al-Hijjah']

function cycleName(cycle: SixtyCycle, chinese: boolean): string {
  if (chinese) return cycle.getName()
  return `${stems[cycle.getHeavenStem().getIndex()]}-${branches[cycle.getEarthBranch().getIndex()]}`
}

function solarTerm(date: LocalDate, solar: SolarDay) {
  const termDay = solar.getTermDay()
  const term = termDay.getSolarTerm()
  // HKO's 1979 almanac records Major Cold on January 21. Tyme places it at 23:59:56 on January 20.
  if (date.year() === 1979 && date.monthValue() === 1) {
    if (date.dayOfMonth() === 20) return { term: term.next(-1), termToday: false }
    if (date.dayOfMonth() === 21) return { term, termToday: true }
  }
  return { term, termToday: termDay.getDayIndex() === 0 }
}

function gridLabels(lunar: ReturnType<typeof lunarFields>, solar: ReturnType<typeof solarTerm>, chinese: boolean) {
  const { month, day } = lunar
  const { term, termToday } = solar
  let lunarShort: string
  if (day === 1) {
    lunarShort = chinese ? month.getName() : `${month.isLeap() ? 'Leap ' : ''}M${month.getMonth()}`
  } else {
    lunarShort = chinese ? LunarDay.NAMES[day - 1] : String(day)
  }
  return { lunarShort, solarTerm: chinese ? term.getName() : terms[term.getIndex()], termToday }
}

// Keep only recently visited day labels as the virtual grid moves through two centuries.
const gridCache = new Map<string, ReturnType<typeof gridLabels>>()
export function gridDayInfo(date: LocalDate, locale: string) {
  const chinese = isChinese(locale)
  const key = `${date.toEpochDay()}:${chinese}`
  const entry = gridCache.get(key)
  if (entry) return entry
  const solar = toSolar(date)
  const info = gridLabels(lunarFields(date, solar), solarTerm(date, solar), chinese)
  if (gridCache.size >= 512) gridCache.delete(gridCache.keys().next().value!)
  gridCache.set(key, info)
  return info
}

export function dayInfo(date: LocalDate, locale: string) {
  const chinese = isChinese(locale)
  const solar = toSolar(date)
  const lunar = lunarFields(date, solar)
  const { month, day } = lunar
  const yearCycle = month.getLunarYear().getSixtyCycle()
  const animal = yearCycle.getEarthBranch().getZodiac()
  const cycleDay = solar.getSixtyCycleDay()
  const term = solarTerm(date, solar)
  // Tyme numbers terms from winter solstice; the four starts of seasons are 3, 9, 15 and 21.
  const seasonIndex = Math.floor(((term.term.getIndex() + 21) % 24) / 6)
  const seasons = chinese ? ['春季', '夏季', '秋季', '冬季'] : ['Spring', 'Summer', 'Autumn', 'Winter']
  const hijri = solar.getHijriDay()
  return {
    ...gridLabels(lunar, term, chinese),
    lunarYear: month.getYear(), lunarMonth: month.getMonthValue(), lunarDay: day,
    lunarDate: chinese ? `${month.getYear()}年${month.getName()}${LunarDay.NAMES[day - 1]}`
      : `Year ${month.getYear()}, ${lunarMonthLabel(month, false).toLowerCase()}, day ${day}`,
    yearCycle: cycleName(yearCycle, chinese),
    monthCycle: cycleName(cycleDay.getMonth(), chinese),
    dayCycle: cycleName(cycleDay.getSixtyCycle(), chinese),
    zodiac: chinese ? animal.getName() : animals[animal.getIndex()],
    season: seasons[seasonIndex],
    hijri: chinese ? hijri.toString() : `${hijri.getDay()} ${hijriMonths[hijri.getMonth() - 1]} ${hijri.getYear()} AH`,
  }
}

const digits = '零一二三四五六七八九'
function chineseNumber(n: number): string {
  if (n < 10) return digits[n]
  const tens = Math.floor(n / 10)
  return `${tens > 1 ? digits[tens] : ''}十${n % 10 ? digits[n % 10] : ''}`
}

const monthNames = new Map<string, number>([['正', 1], ['冬', 11], ['腊', 12]])
const dayNames = new Map<string, number>()
for (let i = 1; i <= 12; i++) monthNames.set(chineseNumber(i), i)
for (let i = 1; i <= 31; i++) {
  dayNames.set(chineseNumber(i), i)
  if (i <= 30) dayNames.set(LunarDay.NAMES[i - 1], i)
}
dayNames.set('廿', 20)
dayNames.set('卅', 30)

function parseYear(text: string): number {
  if (/^\d{4}$/.test(text)) return Number(text)
  if (/^[〇零一二三四五六七八九]{4}$/.test(text)) {
    return Number([...text.replaceAll('〇', '零')].map(char => digits.indexOf(char)).join(''))
  }
  throw new CalendarError('invalid-date')
}

function dateNumber(text: string, names: Map<string, number>): number {
  return /^\d{1,2}$/.test(text) ? Number(text) : names.get(text) ?? NaN
}

export function parseCalendarDate(input: string, referenceToday = today()): LocalDate {
  const text = input.trim().normalize('NFKC').replaceAll('農', '农').replaceAll('曆', '历')
    .replaceAll('閏', '闰').replaceAll('臘', '腊')
  const prefix = /^(农历|公历)\s*/.exec(text)
  const body = text.slice(prefix?.[0].length ?? 0)
  const separated = /^(?:(\d{4})([-/]))?(\d{1,2})([-/])(\d{1,2})$/.exec(body)
  const labelled = /^(?:([\d〇零一二三四五六七八九]+)年)?(闰?)([\d正冬腊一二三四五六七八九十]+)月([\d初廿卅一二三四五六七八九十]+)[日号]?$/.exec(body)
  if (!labelled && (!separated || (separated[2] && separated[2] !== separated[4]))) {
    throw new CalendarError('invalid-date')
  }
  const lunar = prefix ? prefix[1] === '农历' : /[〇零正冬腊闰初廿卅一二三四五六七八九十]/.test(body)
  const yearText = labelled?.[1] ?? separated?.[1]
  const month = dateNumber(labelled?.[3] ?? separated![3], monthNames)
  const day = dateNumber(labelled?.[4] ?? separated![5], dayNames)
  const leap = Boolean(labelled?.[2])
  if (lunar) {
    const year = yearText ? parseYear(yearText) : toSolar(referenceToday).getLunarDay().getYear()
    return lunarDate(year, leap ? -month : month, day)
  }
  if (leap) throw new CalendarError('invalid-date')
  let date: LocalDate
  try {
    date = LocalDate.of(yearText ? parseYear(yearText) : referenceToday.year(), month, day)
  } catch {
    throw new CalendarError('invalid-date')
  }
  return checked(date)
}

export function shiftDate(date: LocalDate, amount: number, unit: ShiftUnit): LocalDate {
  if (!Number.isSafeInteger(amount)) throw new CalendarError('invalid-offset')
  if (Math.abs(amount) > MAX_DATE.toEpochDay() - MIN_DATE.toEpochDay()) throw new CalendarError('out-of-range')
  const methods = { days: 'plusDays', weeks: 'plusWeeks', months: 'plusMonths', years: 'plusYears' } as const
  return checked(checked(date)[methods[unit]](amount))
}

export function rangeStats(first: LocalDate, last: LocalDate) {
  checked(first)
  checked(last)
  const [start, end] = first.isAfter(last) ? [last, first] : [first, last]
  const elapsedDays = end.toEpochDay() - start.toEpochDay()
  const inclusiveDays = elapsedDays + 1
  const weeks = Math.floor(inclusiveDays / 7)
  const weekDaysRemainder = inclusiveDays % 7
  const dayOfWeek = start.dayOfWeek().value()
  let weekends = weeks * 2
  let weekendCount = weeks + (dayOfWeek === 7 ? 1 : 0)
  for (let i = 0; i < weekDaysRemainder; i++) {
    const weekday = (dayOfWeek - 1 + i) % 7 + 1
    if (weekday >= 6) weekends++
    if (weekday === 6) weekendCount++
  }
  const exclusive = end.plusDays(1)
  let months = (exclusive.year() - start.year()) * 12 + exclusive.monthValue() - start.monthValue()
  if (start.plusMonths(months).isAfter(exclusive)) months--
  const monthDaysRemainder = exclusive.toEpochDay() - start.plusMonths(months).toEpochDay()
  return {
    start, end, elapsedDays, inclusiveDays, weeks, weekDaysRemainder, months, monthDaysRemainder,
    weekdays: inclusiveDays - weekends, weekends, weekendCount,
  }
}
