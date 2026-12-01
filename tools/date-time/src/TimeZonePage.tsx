import { lazy, memo, Suspense, useMemo, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { useHostUI } from '@sloppy/tools-dev-sdk'
import { Button, CopyButton, Input, Select } from '@sloppy/ui-sdk'
import { useI18n } from './lang'
import {
  DateTimeError, formatDateTime, formatLocalized, getSystemZone, ISO_PATTERN,
  parseDateInput, unixSeconds, zoneCatalog, zoneTime,
} from './time'
import { useClock } from './useClock'
import { zoneOptions } from './zone-options'

const WorldMap = lazy(() => import('./WorldMap'))
const inputPattern = "yyyy-MM-dd'T'HH:mm:ss"

function TimeOverview({ ms, zone, live }: { ms: number; zone: string; live: boolean }) {
  const { t, locale } = useI18n()
  const { toast } = useHostUI()
  const values = [
    [t('iso'), formatDateTime(ms, zone, ISO_PATTERN)],
    [t('localized'), formatLocalized(ms, zone, locale)],
    [t('seconds'), String(unixSeconds(ms))],
    [t('milliseconds'), String(ms)],
    [t('utc'), formatDateTime(ms, 'UTC', "yyyy-MM-dd HH:mm:ss.SSS 'UTC'")],
  ]
  return (
    <section className="dt-overview" aria-labelledby="dt-overview-title">
      <h2 id="dt-overview-title">{t(live ? 'currentOverview' : 'selectedOverview')}</h2>
      <dl className="dt-values">
        {values.map(([label, value]) => (
          <div key={label} className="dt-value">
            <dt>{label}</dt>
            <dd>
              <span>{value}</span>
              <CopyButton value={value} locale={locale} onCopyResult={ok => {
                if (ok) toast.success(t('copied'))
                else toast.error(t('copyFailed'))
              }} />
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

const ZoneTable = memo(function ZoneTable({ ms }: { ms: number }) {
  const { t, locale } = useI18n()
  const [selected, setSelected] = useState<string[]>([])
  const rows = useMemo(() => zoneCatalog(locale).map(region => ({
    ...region, ...zoneTime(ms, region.id),
  })), [locale, ms])
  const options = useMemo(() => rows.map(row => ({
    value: row.id,
    label: row.name === row.id ? `${row.id} (UTC${row.offset})` : `${row.name} · ${row.id} (UTC${row.offset})`,
    searchText: `${row.searchText} UTC${row.offset}`,
  })), [rows])
  const visible = selected.length ? rows.filter(row => selected.includes(row.id)) : rows
  return (
    <section className="dt-table-section" aria-labelledby="dt-table-title">
      <header className="dt-section-heading">
        <h2 id="dt-table-title">{t('allZones')}</h2>
        <span>{t('count', { n: visible.length })}</span>
      </header>
      <Select multiple showSearch allowClear aria-label={t('filter')}
        placeholder={t('filterHint')} value={selected} options={options} onChange={setSelected} />
      <div className="dt-table-scroll" role="region" aria-labelledby="dt-table-title" tabIndex={0}>
        <table aria-labelledby="dt-table-title">
          <thead><tr>
            <th scope="col">{t('zone')}</th><th scope="col">{t('time')}</th>
            <th scope="col">{t('date')}</th><th scope="col">{t('offset')}</th>
          </tr></thead>
          <tbody>{visible.map(row => (
            <tr key={row.id}>
              <th scope="row">{row.name}{row.name !== row.id && <small>{row.id}</small>}</th>
              <td>{row.time.slice(0, 5)}</td><td>{row.date}</td><td>UTC{row.offset}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </section>
  )
})

export function TimeZonePage() {
  const { locale, t } = useI18n()
  const [zone, setZone] = useState(getSystemZone)
  const [fixed, setFixed] = useState<number | null>(null)
  const [draft, setDraft] = useState<string | null>(null)
  const [error, setError] = useState<DateTimeError | null>(null)
  const now = useClock(fixed === null)
  const ms = fixed ?? now
  const live = fixed === null
  const value = draft ?? formatDateTime(ms, zone, inputPattern)
  const options = useMemo(() => zoneOptions(locale), [locale])

  function edit(input: string, offset?: string) {
    setDraft(input)
    try {
      setFixed(parseDateInput(input, zone, offset).ms)
      setError(null)
    } catch (cause) {
      if (!(cause instanceof DateTimeError)) throw cause
      setFixed(ms)
      setError(cause)
    }
  }

  function reset() {
    setFixed(null)
    setError(null)
    setDraft(null)
  }

  return (
    <div className="dt-zones">
      <div className="dt-reference">
        <div className="dt-field">
          <label htmlFor="dt-reference-time">{t('reference')}</label>
          <div className="dt-reference-input">
            <Input id="dt-reference-time" type="datetime-local" step="any" value={value}
              aria-invalid={!!error} aria-describedby={error ? 'dt-reference-error' : undefined}
              onFocus={() => setDraft(value)}
              onBlur={() => { if (!error) setDraft(null) }}
              onChange={event => edit(event.target.value)} />
            <Button variant="outline" onClick={reset}><RotateCcw aria-hidden="true" />{t('now')}</Button>
          </div>
        </div>
        <div className="dt-field">
          <label htmlFor="dt-reference-zone">{t('referenceZone')}</label>
          <Select id="dt-reference-zone" aria-label={t('referenceZone')} value={zone}
            options={options} showSearch onChange={next => {
              if (!next) return
              setZone(next)
              setError(null)
              setDraft(null)
            }} />
        </div>
        {error && <div className="dt-validation" id="dt-reference-error" role="alert">
          {t(error.code === 'nonexistent-time' ? 'missingTime'
            : error.code === 'ambiguous-time' ? 'repeatedTime' : 'invalidDate')}
          {error.offsets.map(offset => (
            <Button size="sm" variant="outline" key={offset} onClick={() => edit(value, offset)}>
              UTC{offset}
            </Button>
          ))}
        </div>}
      </div>
      {!error && <>
        <Suspense fallback={<p className="dt-map-loading" role="status">{t('mapLoading')}</p>}>
          <WorldMap epochMs={ms} locale={locale} live={live} />
        </Suspense>
        <TimeOverview ms={ms} zone={zone} live={live} />
      </>}
      <div hidden={!!error}>
        <ZoneTable ms={live ? Math.floor(ms / 60000) * 60000 : ms} />
      </div>
    </div>
  )
}
