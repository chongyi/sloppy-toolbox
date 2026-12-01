import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { ArrowRight, Clock3, Pause, Play, RotateCcw } from 'lucide-react'
import { useHostUI } from '@sloppy/tools-dev-sdk'
import { Button, CopyButton, Field, Input, Select, type SelectOption } from '@sloppy/ui-sdk'
import { useI18n } from './lang/timestamp'
import { useClock } from './useClock'
import { zoneOptions } from './zone-options'
import {
  DateTimeError,
  FORMAT_PRESETS,
  detectInputZone,
  formatDateTime,
  getSystemZone,
  parseDateInput,
  parseTimestamp,
  unixSeconds,
  validateFormat,
} from './time'
import './timestamp.css'

type Unit = 'auto' | 'seconds' | 'milliseconds'
type TimestampInput = { text: string; unit: Unit; zone: string; format: string }
type ErrorCode = DateTimeError['code'] | 'failed'
type ZoneOptions = readonly SelectOption<string>[]

function errorCode(error: unknown): ErrorCode {
  return error instanceof DateTimeError ? error.code : 'failed'
}

function Readout({ label, value }: { label: string; value: string }) {
  const { t, locale } = useI18n()
  const { toast } = useHostUI()
  return (
    <div className="ts-readout" role="group" aria-label={label}>
      <dl>
        <dt>{label}</dt>
        <dd>{value}</dd>
      </dl>
      <CopyButton
        value={value}
        locale={locale}
        onCopyResult={ok => ok ? toast.success(t('copied')) : toast.error(t('copyFailed'))}
      />
    </div>
  )
}

function ConversionResult({ children }: { children: ReactNode }) {
  const { t } = useI18n()
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ref.current?.focus()
  }, [])
  return (
    <div ref={ref} tabIndex={-1} className="ts-result" role="region" aria-label={t('result')}>
      {children}
    </div>
  )
}

function LiveTimestamps() {
  const { t } = useI18n()
  const heading = useId()
  const [paused, setPaused] = useState(false)
  const instant = useClock(!paused, 100)

  return (
    <section className="ts-clock" aria-labelledby={heading}>
      <div className="ts-clock-heading">
        <h2 id={heading}><Clock3 size={20} aria-hidden="true" />{t('current')}</h2>
        <Button variant="outline" size="sm" onClick={() => setPaused(value => !value)}>
          {paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
          {t(paused ? 'resume' : 'pause')}
        </Button>
      </div>
      <div className="ts-readouts">
        <Readout label={t('seconds')} value={String(unixSeconds(instant))} />
        <Readout label={t('milliseconds')} value={String(instant)} />
      </div>
    </section>
  )
}

function TimestampToDate({ zones }: { zones: ZoneOptions }) {
  const { t } = useI18n()
  const id = useId()
  const [input, setInput] = useState<TimestampInput>(() => ({
    text: '',
    unit: 'auto',
    zone: getSystemZone(),
    format: FORMAT_PRESETS[0],
  }))
  const { text, unit, zone, format } = input
  const [error, setError] = useState<ErrorCode | null>(null)
  const [output, setOutput] = useState<string | null>(null)
  const validFormat = validateFormat(format)
  const errorKey = validFormat ? error : 'invalid-format'
  const inputError = errorKey === 'invalid-timestamp' || errorKey === 'ambiguous-unit'
  const errorId = id + '-error'

  function updateInput(changes: Partial<TimestampInput>) {
    setInput(previous => ({ ...previous, ...changes }))
    setError(null)
    setOutput(null)
  }

  function convert(event: FormEvent) {
    event.preventDefault()
    setError(null)
    setOutput(null)
    if (!validFormat) return
    try {
      const instant = parseTimestamp(text, unit)
      setOutput(formatDateTime(instant, zone, format))
    } catch (problem) {
      setError(errorCode(problem))
    }
  }

  return (
    <section className="ts-converter" aria-labelledby={id}>
      <h2 id={id}>{t('toDate')}</h2>
      <form onSubmit={convert} noValidate>
        <div className="ts-unit-fields">
          <Field label={t('inputTimestamp')}>
            <Input value={text} inputMode="text" autoComplete="off" spellCheck={false}
              className="ts-code" placeholder="1704067200"
              aria-invalid={inputError} aria-describedby={inputError ? errorId : undefined}
              onChange={event => updateInput({ text: event.target.value })} />
          </Field>
          <div className="ui-field">
            <label className="ui-field-label" htmlFor={id + '-unit'}>{t('unit')}</label>
            <Select<Unit>
              id={id + '-unit'}
              aria-label={t('unit')}
              value={unit}
              options={[
                { value: 'auto', label: t('automatic') },
                { value: 'seconds', label: t('seconds') },
                { value: 'milliseconds', label: t('milliseconds') },
              ]}
              aria-describedby={errorKey === 'ambiguous-unit' ? errorId : undefined}
              onChange={value => value && updateInput({ unit: value })}
            />
          </div>
        </div>
        <div className="ui-field">
          <label className="ui-field-label" htmlFor={id + '-zone'}>{t('targetZone')}</label>
          <div className="ts-zone-row">
            <Select id={id + '-zone'} aria-label={t('targetZone')} showSearch value={zone} options={zones}
              onChange={value => value && updateInput({ zone: value })} />
            <Button variant="outline" size="icon" aria-label={t('systemZone')}
              title={t('systemZone')} onClick={() => updateInput({ zone: getSystemZone() })}>
              <RotateCcw aria-hidden="true" />
            </Button>
          </div>
        </div>
        <div className="ui-field">
          <label className="ui-field-label" htmlFor={id + '-format'}>{t('format')}</label>
          <Input id={id + '-format'} className="ts-code" list={id + '-presets'} value={format}
            autoComplete="off" spellCheck={false} aria-invalid={!validFormat}
            aria-describedby={id + '-format-help' + (validFormat ? '' : ' ' + errorId)}
            onChange={event => updateInput({ format: event.target.value })} />
          <datalist id={id + '-presets'}>
            {FORMAT_PRESETS.map(pattern => <option key={pattern} value={pattern} />)}
          </datalist>
          <p className="ts-hint" id={id + '-format-help'}>{t('formatHint')}</p>
        </div>
        {errorKey && <p className="ts-error" role="alert" id={errorId}>{t(errorKey)}</p>}
        <Button type="submit" className="ts-submit">{t('convert')}<ArrowRight aria-hidden="true" /></Button>
      </form>
      {output !== null && <ConversionResult>
        <Readout label={t('result')} value={output} />
      </ConversionResult>}
    </section>
  )
}

function DateToTimestamp({ zones }: { zones: ZoneOptions }) {
  const { t } = useI18n()
  const id = useId()
  const [text, setText] = useState('')
  const [zone, setZone] = useState(getSystemZone)
  const explicitZone = useMemo(() => detectInputZone(text), [text])
  const selectedZone = explicitZone ?? zone
  const options = useMemo(() => {
    if (zones.some(option => option.value === selectedZone)) return zones
    return [{ value: selectedZone, label: selectedZone }, ...zones]
  }, [selectedZone, zones])
  const [offsets, setOffsets] = useState<readonly string[]>([])
  const [offset, setOffset] = useState<string>()
  const firstOffset = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<ErrorCode | null>(null)
  const [instant, setInstant] = useState<number | null>(null)
  const invalidDate = error === 'invalid-date' || error === 'nonexistent-time'
  const errorId = id + '-error'

  useEffect(() => {
    if (offsets.length > 1) firstOffset.current?.focus()
  }, [offsets])

  function resetInput() {
    setOffsets([])
    setOffset(undefined)
    setError(null)
    setInstant(null)
  }

  function convert(event: FormEvent) {
    event.preventDefault()
    setInstant(null)
    setError(null)
    try {
      setInstant(parseDateInput(text, selectedZone, offset).ms)
    } catch (problem) {
      if (problem instanceof DateTimeError && problem.code === 'ambiguous-time') {
        setOffsets(problem.offsets)
      } else {
        setError(errorCode(problem))
      }
    }
  }

  return (
    <section className="ts-converter" aria-labelledby={id}>
      <h2 id={id}>{t('toTimestamp')}</h2>
      <form onSubmit={convert} noValidate>
        <div className="ui-field">
          <label className="ui-field-label" htmlFor={id + '-date'}>{t('date')}</label>
          <Input id={id + '-date'} className="ts-code" value={text} placeholder="2024-01-01 08:00:00"
            spellCheck={false} autoComplete="off" aria-invalid={invalidDate}
            aria-describedby={id + '-date-help' + (invalidDate ? ' ' + errorId : '')}
            onChange={event => {
              setText(event.target.value)
              resetInput()
            }} />
          <p className="ts-hint" id={id + '-date-help'}>{t('dateHint')}</p>
        </div>
        <div className="ui-field">
          <label className="ui-field-label" htmlFor={id + '-zone'}>{t('inputZone')}</label>
          <Select id={id + '-zone'} aria-label={t('inputZone')} showSearch disabled={!!explicitZone} value={selectedZone}
            options={options}
            onChange={value => {
              if (value) setZone(value)
              resetInput()
            }} />
        </div>
        {offsets.length > 1 && (
          <fieldset className="ts-fold">
            <legend>{t('fold')}</legend>
            {offsets.map((value, index) => <label key={value}>
              <input type="radio" name={id + '-offset'} value={value} checked={offset === value}
                ref={index === 0 ? firstOffset : undefined}
                onChange={() => {
                  setOffset(value)
                  setInstant(null)
                }} /> UTC{value}
            </label>)}
          </fieldset>
        )}
        {error && <p className="ts-error" role="alert" id={errorId}>{t(error)}</p>}
        <Button type="submit" className="ts-submit">{t('convert')}<ArrowRight aria-hidden="true" /></Button>
      </form>
      {instant !== null && <ConversionResult>
        <Readout label={t('seconds')} value={String(unixSeconds(instant))} />
        <Readout label={t('milliseconds')} value={String(instant)} />
      </ConversionResult>}
    </section>
  )
}

export function TimestampPage() {
  const { locale } = useI18n()
  const zones = useMemo(() => zoneOptions(locale), [locale])
  return (
    <div className="ts-page">
      <LiveTimestamps />
      <div className="ts-converters">
        <TimestampToDate zones={zones} />
        <DateToTimestamp zones={zones} />
      </div>
    </div>
  )
}
