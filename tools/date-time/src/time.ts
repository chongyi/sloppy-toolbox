import { Instant, LocalDateTime, ZoneId, ZoneOffset } from '@js-joda/core'
import '@js-joda/timezone'
import { cities, zoneAliases } from './zone-data'

type ErrorCode = 'invalid-date' | 'invalid-zone' | 'ambiguous-time' | 'nonexistent-time'
  | 'invalid-timestamp' | 'ambiguous-unit' | 'invalid-format'

export class DateTimeError extends Error {
  constructor(readonly code: ErrorCode, readonly offsets: string[] = []) {
    super(code)
  }
}

const available = new Set(ZoneId.getAvailableZoneIds())
const zoneCache = new Map<string, ZoneId>()

export function canonicalZone(id: string): string {
  return Object.hasOwn(zoneAliases, id) ? zoneAliases[id] : id
}

function resolveZone(id: string): ZoneId {
  const canonical = canonicalZone(id)
  const cached = zoneCache.get(canonical)
  if (cached) return cached
  if (!available.has(canonical) && !/^UTC[+-]\d\d:\d\d$/.test(canonical)) {
    throw new DateTimeError('invalid-zone')
  }
  try {
    const zone = ZoneId.of(canonical)
    zoneCache.set(canonical, zone)
    return zone
  } catch {
    throw new DateTimeError('invalid-zone')
  }
}

export function getSystemZone(): string {
  const id = Intl.DateTimeFormat().resolvedOptions().timeZone
  if (id) {
    const canonical = canonicalZone(/^[+-]\d\d:\d\d$/.test(id) ? `UTC${id}` : id)
    try {
      resolveZone(canonical)
      return canonical
    } catch { /* System tzdbs can also provide a non-IANA identifier. */ }
  }
  const offset = ZoneOffset.ofTotalMinutes(-new Date().getTimezoneOffset())
  return offset.totalSeconds() === 0 ? 'UTC' : `UTC${offset.id()}`
}

const cityById = new Map(cities.map(row => [row[0], row]))
const otherIds = [...available].filter(id => !cityById.has(id) && canonicalZone(id) === id)
const catalogIds = [...new Set(['UTC', ...cityById.keys(), ...otherIds])].sort()
const aliasesById = new Map<string, string[]>()
for (const [alias, id] of Object.entries(zoneAliases)) {
  const group = aliasesById.get(id) ?? []
  group.push(alias)
  aliasesById.set(id, group)
}

const countries = {
  en: new Intl.DisplayNames('en', { type: 'region' }),
  zh: new Intl.DisplayNames('zh-CN', { type: 'region' }),
}

export function zoneDisplayName(id: string, locale: string): string {
  const canonical = canonicalZone(id)
  if (canonical === 'UTC') return 'UTC'
  const place = cityById.get(canonical)
  if (place) {
    const chinese = locale.toLowerCase().startsWith('zh')
    const city = chinese ? place[2] : place[3] ?? canonical.split('/').at(-1)!.replaceAll('_', ' ')
    const country = countries[chinese ? 'zh' : 'en'].of(place[1])
    return `${city} · ${country}`
  }
  if (canonical.startsWith('Etc/GMT')) {
    const offset = resolveZone(canonical).rules().offset(Instant.EPOCH)
    return `UTC${offset.id()}`
  }
  return canonical
}

export interface CatalogZone { id: string; name: string; searchText: string }
const catalogs = new Map<string, CatalogZone[]>()

export function zoneCatalog(locale: string): CatalogZone[] {
  const lang = locale.toLowerCase().startsWith('zh') ? 'zh' : 'en'
  const cached = catalogs.get(lang)
  if (cached) return cached
  const zones = catalogIds.map(id => {
    const name = zoneDisplayName(id, lang)
    const other = zoneDisplayName(id, lang === 'zh' ? 'en' : 'zh')
    const aliases = aliasesById.get(id) ?? []
    const names = [id, ...aliases]
    const fields = new Set([name, other, cityById.get(id)?.[1], ...names, ...names.map(id => id.replaceAll('_', ' '))])
    return { id, name, searchText: [...fields].filter(Boolean).join(' ') }
  })
  catalogs.set(lang, zones)
  return zones
}

// Unix timestamps and the browser's Date/Intl share millisecond precision and this range.
const maxMillis = 8_640_000_000_000_000
function checkedMillis(ms: number): number {
  if (!Number.isSafeInteger(ms) || Math.abs(ms) > maxMillis) throw new DateTimeError('invalid-timestamp')
  return ms === 0 ? 0 : ms
}

export const unixSeconds = (ms: number) => Math.floor(ms / 1000)
export function parseTimestamp(text: string, unit: 'auto' | 'seconds' | 'milliseconds'): number {
  const match = /^[+-]?(\d+)$/.exec(text.trim())
  if (!match) throw new DateTimeError('invalid-timestamp')
  if (unit === 'auto') {
    if (match[1].length === 10) unit = 'seconds'
    else if (match[1].length === 13) unit = 'milliseconds'
    else throw new DateTimeError('ambiguous-unit')
  }
  return checkedMillis(Number(match[0]) * (unit === 'seconds' ? 1000 : 1))
}

const two = (n: number) => String(n).padStart(2, '0')
function isoYear(year: number) {
  if (year >= 0 && year <= 9999) return String(year).padStart(4, '0')
  const sign = year < 0 ? '-' : '+'
  return sign + String(Math.abs(year)).padStart(6, '0')
}

function offsetText(offset: ZoneOffset) {
  return offset.totalSeconds() === 0 ? '+00:00' : offset.id()
}

function wallTime(ms: number, id: string) {
  const instant = Instant.ofEpochMilli(checkedMillis(ms))
  const offset = resolveZone(id).rules().offset(instant)
  return { local: LocalDateTime.ofInstant(instant, offset), offset }
}

export function zoneTime(ms: number, id: string) {
  const { local, offset } = wallTime(ms, id)
  return {
    date: `${isoYear(local.year())}-${two(local.monthValue())}-${two(local.dayOfMonth())}`,
    time: `${two(local.hour())}:${two(local.minute())}:${two(local.second())}`,
    offset: offsetText(offset),
    offsetMinutes: offset.totalSeconds() / 60,
  }
}

// Parse only the documented year-first forms. LocalDateTime.of enforces actual calendar dates.
const dateSyntax = /^(\d{4})([-/])(\d{2})\2(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(Z|[+-]\d{2}:\d{2})?)?$/
function readDate(text: string) {
  const fields = dateSyntax.exec(text.trim())
  if (!fields) throw new DateTimeError('invalid-date')
  const [, year, , month, day, hour = '0', minute = '0', second = '0', fraction = '', suffix] = fields
  try {
    const local = LocalDateTime.of(+year, +month, +day, +hour, +minute, +second, Number(fraction.padEnd(9, '0')))
    const offset = suffix ? ZoneOffset.of(suffix) : undefined
    return { local, offset }
  } catch {
    throw new DateTimeError('invalid-date')
  }
}

function fixedId(offset: ZoneOffset): string {
  return offset.totalSeconds() === 0 ? 'UTC' : `UTC${offset.id()}`
}

export function detectInputZone(text: string): string | undefined {
  try {
    const { offset } = readDate(text)
    return offset ? fixedId(offset) : undefined
  } catch (error) {
    if (error instanceof DateTimeError) return undefined
    throw error
  }
}

export function parseDateInput(text: string, zone: string, preferredOffset?: string): { ms: number; zone: string } {
  const { local, offset } = readDate(text)
  if (offset) return { ms: local.toInstant(offset).toEpochMilli(), zone: fixedId(offset) }
  const resolved = resolveZone(zone)
  const valid = resolved.rules().validOffsets(local)
  if (valid.length === 0) throw new DateTimeError('nonexistent-time')
  const chosen = valid.length === 1 ? valid[0] : valid.find(option => offsetText(option) === preferredOffset)
  if (!chosen) throw new DateTimeError('ambiguous-time', valid.map(offsetText))
  return { ms: local.toInstant(chosen).toEpochMilli(), zone: canonicalZone(zone) }
}

export const ISO_PATTERN = "yyyy-MM-dd'T'HH:mm:ss.SSSXXX"
export const FORMAT_PRESETS = [
  'yyyy-MM-dd HH:mm:ss',
  'yyyy-MM-dd HH:mm:ss.SSS',
  ISO_PATTERN,
  'yyyy/MM/dd HH:mm:ss',
  'yyyy-MM-dd',
  'HH:mm:ss.SSS',
] as const
const tokens = ['yyyy', 'MM', 'dd', 'HH', 'mm', 'ss', 'SSS', 'XXX'] as const
type FormatToken = typeof tokens[number]
type FormatPart = { token: FormatToken } | { literal: string }

function parseFormat(pattern: string): FormatPart[] {
  const parts: FormatPart[] = []
  let quoted = false
  let literal = ''
  let hasToken = false
  for (let i = 0; i < pattern.length; i++) {
    const char = pattern[i]
    if (char === "'") {
      if (pattern[i + 1] === "'") {
        literal += "'"
        i++
      } else {
        quoted = !quoted
      }
    } else if (!quoted && /\p{Letter}/u.test(char)) {
      let end = i + 1
      while (pattern[end] === char) end++
      const token = pattern.slice(i, end) as FormatToken
      if (!tokens.includes(token)) throw new DateTimeError('invalid-format')
      if (literal) parts.push({ literal })
      literal = ''
      parts.push({ token })
      hasToken = true
      i = end - 1
    } else {
      if (char.charCodeAt(0) < 32) throw new DateTimeError('invalid-format')
      literal += char
    }
  }
  if (quoted || !hasToken) throw new DateTimeError('invalid-format')
  if (literal) parts.push({ literal })
  return parts
}

export function validateFormat(pattern: string): boolean {
  try {
    parseFormat(pattern)
    return true
  } catch (error) {
    if (error instanceof DateTimeError) return false
    throw error
  }
}

export function formatDateTime(ms: number, zone: string, pattern: string): string {
  const parts = parseFormat(pattern)
  const { local, offset } = wallTime(ms, zone)
  const fields: Record<FormatToken, string> = {
    yyyy: isoYear(local.year()),
    MM: two(local.monthValue()), dd: two(local.dayOfMonth()),
    HH: two(local.hour()), mm: two(local.minute()), ss: two(local.second()),
    SSS: String(Math.floor(local.nano() / 1e6)).padStart(3, '0'), XXX: offset.id(),
  }
  return parts.map(part => 'token' in part ? fields[part.token] : part.literal).join('')
}

const localFormatters = new Map<string, Intl.DateTimeFormat>()
export function formatLocalized(ms: number, zone: string, locale: string): string {
  const { local, offset } = wallTime(ms, zone)
  // Intl supplies locale conventions. The pinned tzdb supplies the wall clock.
  const shifted = ms + offset.totalSeconds() * 1000
  if (Math.abs(shifted) > maxMillis) return local.toString().replace('T', ' ')
  let formatter = localFormatters.get(locale)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeStyle: 'medium', timeZone: 'UTC' })
    localFormatters.set(locale, formatter)
  }
  return formatter.format(shifted)
}
