import { useId, useState, type FormEvent } from 'react'
import type { LocalDate } from '@js-joda/core'
import { Button, Input } from '@sloppy/ui-sdk'
import { CalendarError, shiftDate, type ShiftUnit } from './core'
import { useI18n } from './lang/controls'
import './controls.css'

export function RelativeForm({ date, submit, cancel }: {
  date: LocalDate
  submit(result: LocalDate): void
  cancel(): void
}) {
  const { t } = useI18n()
  const id = useId()
  const [amount, setAmount] = useState('1')
  const [direction, setDirection] = useState('later')
  const [unit, setUnit] = useState<ShiftUnit>('days')
  const [error, setError] = useState<CalendarError['code'] | null>(null)

  function apply(event: FormEvent) {
    event.preventDefault()
    const quantity = Number(amount)
    if (!/^\d+$/.test(amount.trim()) || !Number.isSafeInteger(quantity)) {
      setError('invalid-offset')
      return
    }
    try {
      submit(shiftDate(date, direction === 'earlier' ? -quantity : quantity, unit))
    } catch (problem) {
      if (!(problem instanceof CalendarError)) throw problem
      setError(problem.code)
    }
  }

  return (
    <form className="cal-relative-form" onSubmit={apply}>
      <p className="cal-relative-base">{t('base')} <time dateTime={date.toString()}>{date.toString()}</time></p>
      <div className="cal-relative-fields">
        <label>{t('direction')}
          <select aria-label={t('direction')} value={direction} onChange={event => {
            setDirection(event.target.value)
            setError(null)
          }}>
            <option value="later">{t('later')}</option>
            <option value="earlier">{t('earlier')}</option>
          </select>
        </label>
        <label>{t('quantity')}
          <Input value={amount} inputMode="numeric" autoComplete="off" autoFocus
            aria-invalid={error === 'invalid-offset'} aria-describedby={error ? id : undefined}
            onChange={event => {
              setAmount(event.target.value)
              setError(null)
            }} />
        </label>
        <label>{t('unit')}
          <select aria-label={t('unit')} value={unit} onChange={event => {
            setUnit(event.target.value as ShiftUnit)
            setError(null)
          }}>
            {(['days', 'weeks', 'months', 'years'] as const).map(value => (
              <option key={value} value={value}>{t(value)}</option>
            ))}
          </select>
        </label>
      </div>
      {error && <p className="cal-control-error" role="alert" id={id}>{t(error)}</p>}
      <div className="cal-relative-actions">
        <Button variant="outline" onClick={cancel}>{t('cancel')}</Button>
        <Button type="submit">{t('jump')}</Button>
      </div>
    </form>
  )
}
