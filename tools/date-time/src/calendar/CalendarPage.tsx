import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { LocalDate } from '@js-joda/core'
import { ChevronLeft, ChevronRight, Ellipsis, LocateFixed } from 'lucide-react'
import { useHostUI, type ContextMenuAnchor } from '@sloppy/tools-dev-sdk'
import { Button } from '@sloppy/ui-sdk'
import { CalendarGrid, type CalendarGridHandle, type CalendarRange } from './CalendarGrid'
import { JumpControls } from './JumpControls'
import { RelativeForm } from './RelativeForm'
import { dayInfo, inRange, MAX_DATE, MIN_DATE, rangeStats, today as localToday } from './core'
import { controlLabel } from './lang/controls'
import { useI18n } from './messages'
import './calendar.css'

type Calculation = 'length' | 'weekends'
type RangeReport = { kind: Calculation; range: CalendarRange }

const dayActions = ['relative', 'select'] as const
const rangeActions = ['length', 'weekends', 'exit'] as const

// Format the calendar date itself regardless of the system's UTC offset.
function civilDate(date: LocalDate) {
  return new Date(Date.UTC(date.year(), date.monthValue() - 1, date.dayOfMonth(), 12))
}

type StepUnit = 'year' | 'month' | 'day'

const stepLabels = {
  year: ['previousYear', 'nextYear'],
  month: ['previousMonth', 'nextMonth'],
  day: ['previousDay', 'nextDay'],
} as const

function DateStepper({ unit, previous, next, onJump, children }: {
  unit: StepUnit
  previous: LocalDate
  next: LocalDate
  onJump(date: LocalDate): void
  children: ReactNode
}) {
  const { t } = useI18n()
  const [back, forward] = stepLabels[unit]
  return (
    <span className="cal-stepper" data-unit={unit}>
      <Button size="icon" variant="ghost" aria-label={t(back)} title={t(back)}
        disabled={!inRange(previous)} onClick={() => onJump(previous)}><ChevronLeft aria-hidden="true" /></Button>
      {children}
      <Button size="icon" variant="ghost" aria-label={t(forward)} title={t(forward)}
        disabled={!inRange(next)} onClick={() => onJump(next)}><ChevronRight aria-hidden="true" /></Button>
    </span>
  )
}

function DayOverview({ date, onJump }: { date: LocalDate; onJump(date: LocalDate): void }) {
  const { locale, t, formatDate } = useI18n()
  const info = useMemo(() => dayInfo(date, locale), [date, locale])
  const civil = civilDate(date)
  const fields = [
    [t('cycles'), [info.yearCycle, info.monthCycle, info.dayCycle].join(' · ')],
    [t('zodiac'), info.zodiac],
    [t('season'), info.season],
    [t(info.termToday ? 'termToday' : 'term'), info.solarTerm],
    [t('hijri'), info.hijri],
  ]
  return (
    <section className="cal-day-card" aria-label={t('overview')}>
      <div className="cal-day-face">
        <div className="cal-day-dateline">
          <span>{formatDate(civil, { year: 'numeric', month: 'long', timeZone: 'UTC' })}</span>
          <span>{formatDate(civil, { weekday: 'long', timeZone: 'UTC' })}</span>
        </div>
        <DateStepper unit="day" previous={date.minusDays(1)} next={date.plusDays(1)} onJump={onJump}>
          <time className="cal-day-number" dateTime={date.toString()}>{date.dayOfMonth()}</time>
        </DateStepper>
        <p aria-label={t('lunar')}>{info.lunarDate}</p>
      </div>
      <dl className="cal-facts">
        {fields.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
    </section>
  )
}

function RangeResult({ report }: { report: RangeReport }) {
  const { range, kind } = report
  const { locale, t } = useI18n()
  const stats = useMemo(() => rangeStats(range.start, range.end), [range])
  const result = useRef<HTMLElement>(null)
  useEffect(() => { result.current?.focus() }, [report])

  function count(n: number, unit: 'day' | 'week' | 'month' | 'weekend') {
    if (locale === 'en') return `${n} ${unit}${n === 1 ? '' : 's'}`
    return n + ' ' + ({ day: '天', week: '周', month: '个月', weekend: '个周末' })[unit]
  }
  function span(n: number, unit: 'month' | 'week', extra: number) {
    return '+' + count(n, unit) + (extra ? ' ' + count(extra, 'day') : '')
  }
  const fields = kind === 'length' ? [
    [t('inclusive'), '+' + count(stats.inclusiveDays, 'day')],
    [t('distance'), '+' + count(stats.elapsedDays, 'day')],
    [t('weeks'), span(stats.weeks, 'week', stats.weekDaysRemainder)],
    [t('months'), span(stats.months, 'month', stats.monthDaysRemainder)],
  ] : [
    [t('weekendDays'), count(stats.weekends, 'day')],
    [t('weekendCount'), count(stats.weekendCount, 'weekend')],
  ]
  return (
    <section className="cal-range-result" aria-label={t(kind)} tabIndex={-1} ref={result}>
      <h3>{t(kind)}</h3>
      <p>{stats.start.toString()} — {stats.end.toString()}</p>
      <dl className="cal-facts">
        {fields.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
    </section>
  )
}

export default function CalendarPage() {
  const { t, locale, formatDate } = useI18n()
  const { contextMenu, dialog } = useHostUI()
  const [today, setToday] = useState(() => localToday())
  const [selected, setSelected] = useState(() => today.isBefore(MIN_DATE) ? MIN_DATE : today.isAfter(MAX_DATE) ? MAX_DATE : today)
  const [month, setMonth] = useState(() => selected.withDayOfMonth(1))
  const [range, setRange] = useState<CalendarRange | null>(null)
  const [report, setReport] = useState<RangeReport | null>(null)
  const grid = useRef<CalendarGridHandle>(null)
  const menuRequest = useRef(0)

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    function refresh() {
      const date = localToday()
      setToday(previous => previous.equals(date) ? previous : date)
      clearTimeout(timer)
      const midnight = new Date()
      midnight.setHours(24, 0, 0, 0)
      timer = setTimeout(refresh, Math.max(1, midnight.getTime() - Date.now()))
    }
    refresh()
    document.addEventListener('visibilitychange', refresh)
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', refresh) }
  }, [])

  const clearRange = useCallback(() => { setRange(null); setReport(null) }, [])
  function jump(date: LocalDate) {
    clearRange()
    setSelected(date)
    setMonth(date.withDayOfMonth(1))
    grid.current?.goTo(date)
  }
  function adjacentMonth(step: number) {
    const target = month.plusMonths(step)
    return target.withDayOfMonth(Math.min(selected.dayOfMonth(), target.lengthOfMonth()))
  }
  const selectDay = useCallback((date: LocalDate) => {
    clearRange()
    setSelected(date)
  }, [clearRange])
  const updateRange = useCallback((next: CalendarRange) => { setRange(next); setReport(null) }, [])

  async function openMenu(kind: 'day' | 'range', next: CalendarRange, anchor: ContextMenuAnchor, date: LocalDate) {
    const request = ++menuRequest.current
    if (kind === 'day') selectDay(date)
    else setRange(next)

    const actions = kind === 'day' ? dayActions : rangeActions
    const action = await contextMenu.open({
      anchor,
      label: controlLabel(kind === 'day' ? 'dayMenu' : 'rangeMenu'),
      items: actions.map(id => ({ id, label: controlLabel(id) })),
    })
    if (!grid.current || request !== menuRequest.current) return
    switch (action) {
      case null:
        // The host restores the opener on keyboard dismissal. A virtualized day may
        // need scrolling back into view once its grid has regained focus.
        grid.current.restoreMenuFocus(date, anchor instanceof Element ? anchor : undefined)
        break
      case 'relative': {
        const result = await dialog.open<LocalDate>({
          title: controlLabel('relative'),
          render: ({ submit, cancel }) => <RelativeForm date={date} submit={submit} cancel={cancel} />,
        })
        if (result.status === 'submitted' && grid.current) jump(result.value)
        break
      }
      case 'select':
        updateRange({ start: date, end: date })
        grid.current.focusDay(date)
        break
      case 'length':
      case 'weekends':
        setReport({ kind: action, range: next })
        break
      case 'exit':
        clearRange()
        grid.current.focusDay(date)
        break
    }
  }

  const civilMonth = civilDate(month)
  const headingUnits = locale === 'en' ? ['month', 'year'] as const : ['year', 'month'] as const

  return (
    <div className="cal-page" onKeyDown={event => {
      if (event.key === 'Escape' && range && !event.defaultPrevented && event.currentTarget.contains(event.target as Node)) {
        event.preventDefault()
        clearRange()
        grid.current?.focusDay(range.end)
      }
    }}>
      <JumpControls selected={selected} today={today} onJump={jump} />
      <div className="cal-columns">
        <section className="cal-month" aria-label={t('calendar')}>
          <header className="cal-month-toolbar">
            <h2 aria-label={formatDate(civilMonth, { year: 'numeric', month: 'long', timeZone: 'UTC' })}>
              {headingUnits.map(unit => {
                const step = unit === 'year' ? 12 : 1
                return (
                  <DateStepper key={unit} unit={unit} previous={adjacentMonth(-step)} next={adjacentMonth(step)} onJump={jump}>
                    <span>{formatDate(civilMonth, { [unit]: unit === 'year' ? 'numeric' : 'long', timeZone: 'UTC' })}</span>
                  </DateStepper>
                )
              })}
            </h2>
            <Button size="sm" variant="outline" disabled={!inRange(today)}
              onClick={() => jump(localToday())}><LocateFixed />{t('today')}</Button>
          </header>
          <CalendarGrid ref={grid} locale={locale} today={today} selected={selected} range={range}
            onSelect={selectDay} onMenu={openMenu} onRangeChange={updateRange}
            onExitRange={clearRange} onVisibleMonth={setMonth} />
          <div className="cal-grid-help">
            <p>{t(range ? 'selecting' : 'instructions')}</p>
            {range && <Button variant="outline" size="sm" aria-haspopup="menu"
              onClick={event => void openMenu('range', range, event.currentTarget, range.end)}>
              <Ellipsis />{t('rangeActions')}
            </Button>}
          </div>
        </section>
        <div className="cal-side">
          {report && <RangeResult report={report} />}
          <DayOverview date={selected} onJump={jump} />
        </div>
      </div>
    </div>
  )
}
