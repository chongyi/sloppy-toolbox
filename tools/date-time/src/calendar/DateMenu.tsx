import { useId, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import type { LocalDate } from '@js-joda/core'
import { useHostUI } from '@sloppy/tools-dev-sdk'
import { Button, Input } from '@sloppy/ui-sdk'
import { Popover, PopoverAnchor, PopoverContent } from '@sloppy/ui-sdk/components/popover'
import type { CalendarPoint } from './CalendarGrid'
import { CalendarError, shiftDate, type ShiftUnit } from './core'
import { useI18n } from './lang/controls'
import './controls.css'

export type MenuPoint = CalendarPoint
export type CalendarMenuState =
  | { kind: 'day'; point: MenuPoint; date: LocalDate }
  | { kind: 'range'; point: MenuPoint }
  | null

type RangeCalculation = 'length' | 'weekends'

function RelativeForm({ date, submit, cancel }: {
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

export function DateMenu({ menu, onClose, onJump, onStartRange, onCalculate, onExitRange }: {
  menu: CalendarMenuState
  onClose(): void
  onJump(date: LocalDate): void
  onStartRange(date: LocalDate): void
  onCalculate(calculation: RangeCalculation): void
  onExitRange(): void
}) {
  const { t } = useI18n()
  const { dialog } = useHostUI()
  const first = useRef<HTMLButtonElement>(null)
  const anchor = useMemo(() => ({
    current: menu ? { getBoundingClientRect: () => new DOMRect(menu.point.x, menu.point.y, 0, 0) } : null,
  }), [menu])
  if (!menu) return null

  async function relative(date: LocalDate) {
    onClose()
    const result = await dialog.open<LocalDate>({
      title: t('relative'),
      render: ({ submit, cancel }) => <RelativeForm date={date} submit={submit} cancel={cancel} />,
    })
    if (result.status === 'submitted') onJump(result.value)
  }

  function finish(action: () => void) {
    onClose()
    action()
  }

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    const items = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')]
    const current = items.indexOf(document.activeElement as HTMLButtonElement)
    let next: number
    switch (event.key) {
      case 'ArrowDown': next = (current + 1) % items.length; break
      case 'ArrowUp': next = (current - 1 + items.length) % items.length; break
      case 'Home': next = 0; break
      case 'End': next = items.length - 1; break
      case 'Tab':
        onClose()
        return
      default: return
    }
    event.preventDefault()
    items[next].focus()
  }

  const items = menu.kind === 'day'
    ? [
      { text: t('relative'), run: () => { void relative(menu.date) } },
      { text: t('select'), run: () => finish(() => onStartRange(menu.date)) },
    ]
    : [
      { text: t('length'), run: () => finish(() => onCalculate('length')) },
      { text: t('weekends'), run: () => finish(() => onCalculate('weekends')) },
      { text: t('exit'), run: () => finish(onExitRange) },
    ]

  return (
    <Popover key={menu.kind} open onOpenChange={open => { if (!open) onClose() }}>
      <PopoverAnchor virtualRef={anchor} />
      <PopoverContent role="menu" aria-label={t(menu.kind === 'day' ? 'dayMenu' : 'rangeMenu')}
        align="start" collisionPadding={8} sideOffset={2} className="cal-date-menu"
        onOpenAutoFocus={event => { event.preventDefault(); first.current?.focus() }}
        onCloseAutoFocus={event => event.preventDefault()}
        onContextMenu={event => event.preventDefault()} onKeyDown={navigate}>
        {items.map((item, index) => (
          <Button key={item.text} ref={index === 0 ? first : undefined} variant="ghost" size="sm"
            role="menuitem" tabIndex={-1} onClick={item.run}>{item.text}</Button>
        ))}
      </PopoverContent>
    </Popover>
  )
}
