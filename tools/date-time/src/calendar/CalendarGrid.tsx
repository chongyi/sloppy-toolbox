import { LocalDate } from '@js-joda/core'
import { useToolViewport } from '@sloppy/tools-dev-sdk'
import {
  memo, useEffect, useId, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState,
  type KeyboardEvent, type PointerEvent, type Ref,
} from 'react'
import { gridDayInfo, MAX_DATE, MIN_DATE } from './core'
import './grid.css'

export type CalendarRange = { start: LocalDate; end: LocalDate }
type CalendarPoint = { x: number; y: number }
export interface CalendarGridHandle {
  goTo(date: LocalDate): void
  focusDay(date: LocalDate): void
  restoreMenuFocus(date: LocalDate, opener?: Element): void
}
type Locale = 'zh-CN' | 'en'
interface CalendarGridProps {
  ref?: Ref<CalendarGridHandle>
  locale: Locale
  today: LocalDate
  selected: LocalDate
  range: CalendarRange | null
  onSelect(date: LocalDate): void
  onRangeChange(range: CalendarRange): void
  onExitRange(): void
  onMenu(kind: 'day' | 'range', range: CalendarRange, point: CalendarPoint, focusDate: LocalDate): void
  onVisibleMonth(monthFirst: LocalDate): void
}

const copy = {
  'zh-CN': {
    title: '万年历', days: ['周一', '周二', '周三', '周四', '周五', '周六', '周日'],
    keys: '方向键移动，回车选择日期。Shift 加方向键扩选，回车打开选区菜单。Shift 加 F10 打开日期菜单，Esc 退出选择模式。',
  },
  en: {
    title: 'Perpetual calendar', days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    keys: 'Use the arrow keys to move and Enter to select a day. Extend a range with Shift and the arrow keys, then press Enter for its menu. Shift+F10 opens the date menu. Escape exits selection mode.',
  },
}
const rowHeight = 68
const minDay = MIN_DATE.toEpochDay()
const maxDay = MAX_DATE.toEpochDay()
const firstMonday = minDay - MIN_DATE.dayOfWeek().value() + 1
const weekOf = (day: number) => Math.floor((day - firstMonday) / 7)
const totalWeeks = weekOf(maxDay) + 1
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
const boundedDay = (day: number) => clamp(day, minDay, maxDay)
const englishMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

type Gesture = {
  pointerId: number
  origin: CalendarPoint
  point: CalendarPoint
  day: number
  anchor: CalendarRange | null
  end: number
  moved: boolean
  menuOpened: boolean
}

function eventDay(target: EventTarget | null) {
  if (!(target instanceof Element)) return null
  const value = target.closest<HTMLElement>('[data-epoch]')?.dataset.epoch
  return value === undefined ? null : Number(value)
}

const Week = memo(function Week({ index, locale, id, today, selected, rangeStart, rangeEnd, active }: {
  index: number; locale: Locale; id: string; today: number; selected: number
  rangeStart?: number; rangeEnd?: number; active: number
}) {
  const days = useMemo(() => Array.from({ length: 7 }, (_, column) => {
    const epoch = firstMonday + index * 7 + column
    if (epoch < minDay || epoch > maxDay) return null
    const date = LocalDate.ofEpochDay(epoch)
    const { lunarShort, solarTerm, termToday } = gridDayInfo(date, locale)
    return { epoch, iso: date.toString(), number: date.dayOfMonth(), month: date.monthValue(), lunarShort, solarTerm, termToday }
  }), [index, locale])
  return (
    <div className="dt-cal-week" role="row" aria-rowindex={index + 2} style={{ height: rowHeight }}>
      {days.map((day, col) => {
        if (!day) return <div key={col} role="gridcell" aria-disabled="true" className="dt-cal-blank" />
        const inRange = rangeStart !== undefined && rangeEnd !== undefined && day.epoch >= Math.min(rangeStart, rangeEnd) && day.epoch <= Math.max(rangeStart, rangeEnd)
        const isSelected = rangeStart === undefined && day.epoch === selected
        const monthLabel = locale === 'en' ? englishMonths[day.month - 1] : day.month + '月'
        return (
          <div key={col} role="gridcell" id={id + '-' + day.epoch} data-date={day.iso} data-epoch={day.epoch}
            aria-label={[day.iso, day.lunarShort, day.termToday && day.solarTerm].filter(Boolean).join(' · ')}
            aria-current={day.epoch === today ? 'date' : undefined} aria-selected={inRange || isSelected}
            data-shade={day.month % 2 === 0 || undefined} data-month-edge={day.number <= 7 || undefined}
            data-first={day.number === 1 || undefined} data-today={day.epoch === today || undefined}
            data-active={active === day.epoch || undefined} data-range={inRange || undefined}
            data-endpoint={day.epoch === rangeStart || day.epoch === rangeEnd || undefined}
            data-selected={isSelected || undefined} className="dt-cal-day">
            <span className="dt-cal-day-heading">
              {day.number === 1 && <span className="dt-cal-month">{monthLabel}</span>}
              <span className="dt-cal-number">{day.number}</span>
            </span>
            <span className="dt-cal-secondary" data-term={day.termToday || undefined}>
              {day.termToday ? day.solarTerm : day.lunarShort}
            </span>
          </div>
        )
      })}
    </div>
  )
})

export function CalendarGrid(props: CalendarGridProps) {
  const { ref, locale, today, selected, range } = props
  const { contentRect } = useToolViewport()
  const boundsRef = useRef(contentRect)
  boundsRef.current = contentRect
  const latest = useRef(props)
  latest.current = props
  const id = useId()
  const grid = useRef<HTMLDivElement>(null)
  const scroll = useRef<HTMLDivElement>(null)
  const gesture = useRef<Gesture | null>(null)
  const longPress = useRef(0)
  const animation = useRef(0)
  const lastMonth = useRef('')
  const [active, setActive] = useState(() => boundedDay(selected.toEpochDay()))
  const [windowRows, setWindowRows] = useState(() => {
    const index = weekOf(boundedDay(selected.toEpochDay()))
    return { start: Math.max(0, index - 6), end: Math.min(totalWeeks, index + 8) }
  })

  function syncWindow() {
    const box = scroll.current
    if (!box) return
    const first = Math.floor(box.scrollTop / rowHeight)
    const last = Math.ceil((box.scrollTop + box.clientHeight) / rowHeight)
    const start = Math.max(0, first - 3)
    const end = Math.min(totalWeeks, last + 3)
    setWindowRows(previous => previous.start === start && previous.end === end ? previous : { start, end })
    // The row containing the first of a month belongs to the new month for navigation.
    const atEnd = box.scrollTop + box.clientHeight >= totalWeeks * rowHeight - 1
    const topDate = atEnd ? MAX_DATE : LocalDate.ofEpochDay(boundedDay(firstMonday + first * 7 + 6))
    const month = topDate.withDayOfMonth(1)
    if (month.toString() !== lastMonth.current) {
      lastMonth.current = month.toString()
      latest.current.onVisibleMonth(month)
    }
  }

  function showDay(date: LocalDate, alignMonth: boolean) {
    const box = scroll.current
    if (!box) return
    const epoch = boundedDay(date.toEpochDay())
    const top = weekOf(epoch) * rowHeight
    if (alignMonth) {
      const monthStart = boundedDay(LocalDate.ofEpochDay(epoch).withDayOfMonth(1).toEpochDay())
      box.scrollTop = weekOf(monthStart) * rowHeight
    }
    if (top < box.scrollTop) box.scrollTop = top
    if (top + rowHeight > box.scrollTop + box.clientHeight) box.scrollTop = top + rowHeight - box.clientHeight
    setActive(epoch)
    syncWindow()
  }

  function focusDay(date: LocalDate) {
    showDay(date, false)
    grid.current?.focus({ preventScroll: true })
  }

  useImperativeHandle(ref, () => ({
    goTo(date) { showDay(date, true) },
    focusDay,
    restoreMenuFocus(date, opener) {
      if (document.activeElement === (opener ?? grid.current)) focusDay(date)
    },
  }))

  useLayoutEffect(() => {
    showDay(latest.current.selected, true)
    const box = scroll.current
    if (!box) return
    const observer = new ResizeObserver(syncWindow)
    observer.observe(box)
    return () => observer.disconnect()
  }, [])

  function stopGesture(restore: boolean) {
    window.clearTimeout(longPress.current)
    cancelAnimationFrame(animation.current)
    animation.current = 0
    const current = gesture.current
    gesture.current = null
    if (restore && current?.anchor && current.end !== current.anchor.end.toEpochDay()) {
      latest.current.onRangeChange(current.anchor)
    }
    if (current && scroll.current?.hasPointerCapture(current.pointerId)) {
      scroll.current.releasePointerCapture(current.pointerId)
    }
  }

  useEffect(() => {
    const cancel = () => stopGesture(true)
    const hidden = () => { if (document.hidden) cancel() }
    window.addEventListener('blur', cancel)
    document.addEventListener('visibilitychange', hidden)
    return () => {
      window.removeEventListener('blur', cancel)
      document.removeEventListener('visibilitychange', hidden)
      stopGesture(false)
    }
  }, [])

  function geometry() {
    const box = scroll.current!
    const rect = box.getBoundingClientRect()
    const host = boundsRef.current
    const top = Math.max(rect.top, host.top)
    const bottom = Math.min(rect.top + box.clientHeight, host.bottom)
    return { box, rect, top, bottom }
  }

  function pointedDay(point: CalendarPoint, bounds: ReturnType<typeof geometry>) {
    const { box, rect, top, bottom } = bounds
    const x = clamp(point.x - rect.left, 0, box.clientWidth - 1)
    const y = clamp(point.y, top, bottom - 1) - rect.top + box.scrollTop
    const week = Math.floor(y / rowHeight)
    return boundedDay(firstMonday + week * 7 + Math.floor(x * 7 / box.clientWidth))
  }

  function extend(current: Gesture, epoch: number) {
    if (!current.anchor || epoch === current.end) return
    current.end = epoch
    setActive(epoch)
    latest.current.onRangeChange({ start: current.anchor.start, end: LocalDate.ofEpochDay(epoch) })
  }

  function edgeScroll() {
    if (animation.current) return
    let previous = performance.now()
    const frame = (time: number) => {
      animation.current = 0
      const current = gesture.current
      if (!current?.anchor || !current.moved) return
      const bounds = geometry()
      const band = Math.min(42, (bounds.bottom - bounds.top) / 4)
      if (band <= 0) return
      const distanceTop = current.point.y - bounds.top
      const distanceBottom = bounds.bottom - current.point.y
      const force = clamp((band - distanceBottom) / band, 0, 1) - clamp((band - distanceTop) / band, 0, 1)
      if (!force) return
      const box = bounds.box
      const before = box.scrollTop
      // At very low speeds CSSOM rounds fractional scrollTop writes, so move at least one pixel.
      const step = Math.max(1, Math.abs(force) * Math.min(50, time - previous) * 0.42)
      box.scrollTop += Math.sign(force) * step
      previous = time
      extend(current, pointedDay(current.point, bounds))
      if (box.scrollTop !== before) animation.current = requestAnimationFrame(frame)
    }
    animation.current = requestAnimationFrame(frame)
  }

  function openMenu(kind: 'day' | 'range', selection: CalendarRange, point: CalendarPoint, day: LocalDate) {
    grid.current?.focus({ preventScroll: true })
    setActive(day.toEpochDay())
    latest.current.onMenu(kind, selection, point, day)
  }

  function pointerDown(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0 || gesture.current) return
    const epoch = eventDay(event.target)
    if (epoch === null) return
    // The grid owns keyboard focus. A compatibility mousedown would focus the scrolling
    // rowgroup instead, dismissing a long-press menu. Native panning follows touch-action.
    event.preventDefault()
    const point = { x: event.clientX, y: event.clientY }
    const current: Gesture = { pointerId: event.pointerId, day: epoch, origin: point, point,
      anchor: range, end: range ? range.end.toEpochDay() : epoch, moved: false, menuOpened: false }
    gesture.current = current
    event.currentTarget.setPointerCapture(event.pointerId)
    grid.current?.focus({ preventScroll: true })
    if (range) {
      extend(current, epoch)
      return
    }
    if (event.pointerType !== 'mouse') {
      longPress.current = window.setTimeout(() => {
        if (gesture.current !== current || current.moved || current.menuOpened) return
        current.menuOpened = true
        const date = LocalDate.ofEpochDay(epoch)
        openMenu('day', { start: date, end: date }, point, date)
      }, 500)
    }
  }

  function pointerMove(event: PointerEvent<HTMLDivElement>) {
    const current = gesture.current
    if (!current || current.pointerId !== event.pointerId || current.menuOpened) return
    current.point = { x: event.clientX, y: event.clientY }
    if (!current.moved && Math.hypot(current.point.x - current.origin.x, current.point.y - current.origin.y) < 6) return
    current.moved = true
    window.clearTimeout(longPress.current)
    if (current.anchor) {
      extend(current, pointedDay(current.point, geometry()))
      edgeScroll()
    }
  }

  function pointerUp(event: PointerEvent<HTMLDivElement>) {
    const current = gesture.current
    if (!current || current.pointerId !== event.pointerId) return
    const point = { x: event.clientX, y: event.clientY }
    stopGesture(false)
    if (current.menuOpened) return
    if (current.anchor) {
      const end = LocalDate.ofEpochDay(pointedDay(point, geometry()))
      const selection = { start: current.anchor.start, end }
      latest.current.onRangeChange(selection)
      openMenu('range', selection, point, end)
    } else if (!current.moved) {
      setActive(current.day)
      latest.current.onSelect(LocalDate.ofEpochDay(current.day))
    }
  }

  function keyboardPoint(epoch: number): CalendarPoint {
    const { box, rect, top, bottom } = geometry()
    return {
      x: rect.left + ((epoch - firstMonday) % 7 + 0.5) * box.clientWidth / 7,
      y: clamp(rect.top + (weekOf(epoch) + 0.65) * rowHeight - box.scrollTop, top, bottom),
    }
  }

  function keyDown(event: KeyboardEvent<HTMLDivElement>) {
    const box = scroll.current!
    // After free scrolling, keyboard navigation resumes in the visible week.
    const first = Math.floor(box.scrollTop / rowHeight)
    const last = Math.ceil((box.scrollTop + box.clientHeight) / rowHeight) - 1
    const from = weekOf(active) < first || weekOf(active) > last
      ? boundedDay(firstMonday + first * 7 + (active - firstMonday) % 7) : active
    const day = LocalDate.ofEpochDay(from)
    const delta: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }
    let next = from
    if (event.key in delta) next += delta[event.key]
    else if (event.key === 'Home') next -= day.dayOfWeek().value() - 1
    else if (event.key === 'End') next += 7 - day.dayOfWeek().value()
    else if (event.key === 'PageUp' || event.key === 'PageDown') next = day.plusMonths(event.key === 'PageUp' ? -1 : 1).toEpochDay()
    else if (event.key === 'Escape') {
      if (!range) return
      event.preventDefault()
      stopGesture(false)
      latest.current.onExitRange()
      return
    } else if (event.key === 'Enter' || event.key === ' ' || event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey)) {
      event.preventDefault()
      if (range) openMenu('range', range, keyboardPoint(from), day)
      else if (event.key === 'ContextMenu' || event.key === 'F10') openMenu('day', { start: day, end: day }, keyboardPoint(from), day)
      else { setActive(from); latest.current.onSelect(day) }
      return
    } else return
    event.preventDefault()
    const destination = LocalDate.ofEpochDay(boundedDay(next))
    if (event.shiftKey) latest.current.onRangeChange({ start: range?.start ?? day, end: destination })
    showDay(destination, false)
  }

  const visibleActive = weekOf(active) >= windowRows.start && weekOf(active) < windowRows.end
  return (
    <div className="dt-cal-grid" ref={grid} role="grid" tabIndex={0} aria-label={copy[locale].title}
      aria-rowcount={totalWeeks + 1} aria-colcount={7} aria-multiselectable="true"
      aria-activedescendant={visibleActive ? id + '-' + active : undefined} aria-describedby={id + '-keys'}
      onKeyDown={keyDown}>
      <span hidden id={id + '-keys'}>{copy[locale].keys}</span>
      <div className="dt-cal-weekdays" role="row" aria-rowindex={1}>
        {copy[locale].days.map(day => <span role="columnheader" key={day}>{day}</span>)}
      </div>
      <div ref={scroll} className="dt-cal-scroll" role="rowgroup" tabIndex={-1} data-calendar-scroll=""
        data-range-mode={!!range} onScroll={syncWindow} onPointerDown={pointerDown}
        onPointerMove={pointerMove} onPointerUp={pointerUp}
        onPointerCancel={() => stopGesture(true)} onLostPointerCapture={() => stopGesture(true)}
        onContextMenu={event => {
          event.preventDefault()
          if (gesture.current?.menuOpened) return
          const epoch = eventDay(event.target) ?? gesture.current?.day
          if (epoch == null) return
          if (gesture.current) gesture.current.menuOpened = true
          const date = LocalDate.ofEpochDay(epoch)
          openMenu(range ? 'range' : 'day', range ?? { start: date, end: date },
            { x: event.clientX, y: event.clientY }, date)
        }}
        onClick={event => {
          // Assistive technology can activate a cell without sending pointer events.
          if (event.detail !== 0) return
          const epoch = eventDay(event.target)
          if (epoch === null) return
          const date = LocalDate.ofEpochDay(epoch)
          if (range) {
            const selection = { start: range.start, end: date }
            latest.current.onRangeChange(selection)
            openMenu('range', selection, keyboardPoint(epoch), date)
          } else { setActive(epoch); latest.current.onSelect(date) }
        }}>
        <div style={{ height: totalWeeks * rowHeight, position: 'relative' }} role="presentation">
          <div className="dt-cal-rendered" style={{ top: windowRows.start * rowHeight }} role="presentation">
            {Array.from({ length: windowRows.end - windowRows.start }, (_, i) => {
              const index = i + windowRows.start
              return <Week key={index} index={index} locale={locale} id={id} today={today.toEpochDay()}
                selected={selected.toEpochDay()} rangeStart={range?.start.toEpochDay()} rangeEnd={range?.end.toEpochDay()}
                active={active} />
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
