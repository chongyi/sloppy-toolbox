import { useId, useMemo, useRef, useState, type FormEvent } from 'react'
import { LocalDate } from '@js-joda/core'
import { ChevronDown, Search } from 'lucide-react'
import { Button, Input, Popover } from '@sloppy/ui-sdk'
import type { Locale } from '@sloppy/tools-dev-sdk'
import {
  CalendarError, MAX_DATE, MAX_LUNAR_YEAR, MIN_DATE, MIN_LUNAR_YEAR,
  dayInfo, lunarDate, lunarMonths, parseCalendarDate,
} from './core'
import { useI18n } from './lang/controls'
import './controls.css'

type CalendarKind = 'gregorian' | 'lunar'
type Parts = { year: number; month: number; day: number }
type PickerMonth = { month: number; label: string; minDay: number; maxDay: number }

function numbers(first: number, last: number) {
  return Array.from({ length: last - first + 1 }, (_, index) => first + index)
}

const years = {
  gregorian: numbers(MIN_DATE.year(), MAX_DATE.year()),
  lunar: numbers(MIN_LUNAR_YEAR, MAX_LUNAR_YEAR),
}

function dateParts(date: LocalDate, kind: CalendarKind, locale: Locale): Parts {
  if (kind === 'gregorian') {
    return { year: date.year(), month: date.monthValue(), day: date.dayOfMonth() }
  }
  const info = dayInfo(date, locale)
  return { year: info.lunarYear, month: info.lunarMonth, day: info.lunarDay }
}

function monthsInYear(kind: CalendarKind, year: number, locale: Locale): PickerMonth[] {
  if (kind === 'lunar') return lunarMonths(year, locale)
  return numbers(1, 12).map(month => ({
    month, label: String(month), minDay: 1, maxDay: LocalDate.of(year, month, 1).lengthOfMonth(),
  }))
}

function DatePicker({ kind, selected, onJump }: {
  kind: CalendarKind
  selected: LocalDate
  onJump(date: LocalDate): void
}) {
  const { t, locale } = useI18n()
  const [parts, setParts] = useState(() => dateParts(selected, kind, locale))
  const [error, setError] = useState<CalendarError['code'] | null>(null)
  const months = useMemo(() => monthsInYear(kind, parts.year, locale), [kind, parts.year, locale])
  const current = months.find(item => item.month === parts.month)!

  function selectMonth(year: number, month: number, options: PickerMonth[]) {
    const choice = options.find(item => item.month === month)
      ?? options.find(item => item.month === Math.abs(month))
      ?? (Math.abs(month) < Math.abs(options[0].month) ? options[0] : options[options.length - 1])
    setParts({
      year, month: choice.month, day: Math.max(choice.minDay, Math.min(choice.maxDay, parts.day)),
    })
    setError(null)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    try {
      const { year, month, day } = parts
      onJump(kind === 'lunar' ? lunarDate(year, month, day) : LocalDate.of(year, month, day))
    } catch (problem) {
      if (!(problem instanceof CalendarError)) throw problem
      setError(problem.code)
    }
  }

  return (
    <form className="cal-picker" onSubmit={submit}>
      <div className="cal-picker-fields">
        <label>
          {t('year')}
          <select aria-label={t('year')} value={parts.year} onChange={event => {
            const year = Number(event.target.value)
            selectMonth(year, parts.month, monthsInYear(kind, year, locale))
          }}>
            {years[kind].map(year => <option key={year} value={year}>{year}</option>)}
          </select>
        </label>
        <label>
          {t('month')}
          <select aria-label={t('month')} value={parts.month} onChange={event => selectMonth(parts.year, Number(event.target.value), months)}>
            {months.map(item => <option key={item.month} value={item.month}>{item.label}</option>)}
          </select>
        </label>
        <label>
          {t('day')}
          <select aria-label={t('day')} value={parts.day} onChange={event => {
            setParts({ ...parts, day: Number(event.target.value) })
            setError(null)
          }}>
            {numbers(current.minDay, current.maxDay).map(day => <option key={day} value={day}>{day}</option>)}
          </select>
        </label>
      </div>
      {error && <p className="cal-control-error" role="alert">{t(error)}</p>}
      <Button type="submit" size="sm">{t('jump')}</Button>
    </form>
  )
}

export function JumpControls({ selected, today, onJump }: {
  selected: LocalDate
  today: LocalDate
  onJump(date: LocalDate): void
}) {
  const { t } = useI18n()
  const errorId = useId()
  const input = useRef<HTMLInputElement>(null)
  const [text, setText] = useState('')
  const [error, setError] = useState<CalendarError['code'] | null>(null)
  const [picker, setPicker] = useState<CalendarKind | null>(null)

  function jump(date: LocalDate) {
    setError(null)
    setPicker(null)
    onJump(date)
  }

  function search(event: FormEvent) {
    event.preventDefault()
    try {
      jump(parseCalendarDate(text, today))
    } catch (problem) {
      if (!(problem instanceof CalendarError)) throw problem
      setError(problem.code)
      input.current?.focus()
    }
  }

  return (
    <div className="cal-jump-controls">
      <form className="cal-search-form" onSubmit={search} role="search" aria-label={t('search')}>
        <div className="cal-search-field">
          <Search size={16} aria-hidden="true" />
          <Input ref={input} aria-label={t('search')} value={text} placeholder={t('example')}
            spellCheck={false} autoComplete="off" aria-invalid={!!error}
            aria-describedby={error ? errorId : undefined}
            onChange={event => { setText(event.target.value); setError(null) }} />
        </div>
        <Button type="submit" variant="outline">{t('jump')}</Button>
      </form>
      <div className="cal-picker-triggers">
        {(['gregorian', 'lunar'] as const).map(kind => (
          <Popover key={kind} open={picker === kind} aria-label={t(kind)}
            onOpenChange={open => setPicker(current => open ? kind : current === kind ? null : current)}
            align="start" content={<DatePicker key={selected.toString()} kind={kind} selected={selected} onJump={jump} />}>
            <Button variant="outline">{t(kind)}<ChevronDown aria-hidden="true" /></Button>
          </Popover>
        ))}
      </div>
      {error && <p id={errorId} className="cal-control-error" role="alert">{t(error)}</p>}
    </div>
  )
}
