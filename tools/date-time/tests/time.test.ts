import assert from 'node:assert/strict'
import test from 'node:test'
import { ZoneId } from '@js-joda/core'
import {
  canonicalZone, DateTimeError, detectInputZone, formatDateTime, formatLocalized, ISO_PATTERN,
  parseDateInput, parseTimestamp, unixSeconds, validateFormat, zoneCatalog, zoneTime,
} from '../src/time'

function failsWith(code: DateTimeError['code']) {
  return (error: unknown) => error instanceof DateTimeError && error.code === code
}

test('every pinned timezone is represented, with geographical rows and searchable aliases', () => {
  const zh = zoneCatalog('zh-CN')
  const en = zoneCatalog('en')
  const rows = new Set(zh.map(zone => zone.id))
  assert.equal(rows.size, zh.length)
  for (const id of ZoneId.getAvailableZoneIds()) assert.ok(rows.has(canonicalZone(id)), id)
  assert.ok(rows.has('UTC'))
  assert.ok(rows.has('Europe/Mariehamn'))
  assert.ok(rows.has('America/Coyhaique'))
  assert.ok(!rows.has('Asia/Calcutta'))
  const kolkata = zh.find(zone => zone.id === 'Asia/Kolkata')!
  assert.match(kolkata.name, /加尔各答/)
  assert.match(kolkata.searchText, /India/)
  assert.match(kolkata.searchText, /Asia\/Calcutta/)
  assert.match(en.find(zone => zone.id === 'Europe/Kyiv')!.name, /Kyiv/)
})

test('one instant yields the local date, DST and fractional offset in each region', () => {
  const ms = Date.UTC(2024, 0, 1, 2, 3, 4)
  assert.deepEqual(zoneTime(ms, 'America/New_York'), {
    date: '2023-12-31', time: '21:03:04', offset: '-05:00', offsetMinutes: -300,
  })
  assert.equal(zoneTime(ms, 'Asia/Kathmandu').time, '07:48:04')
  assert.equal(zoneTime(ms, 'Etc/GMT-14').offset, '+14:00')
  assert.equal(zoneTime(ms, 'Etc/GMT+12').date, '2023-12-31')
  assert.equal(zoneTime(Date.UTC(2024, 6, 1), 'US/Eastern').offset, '-04:00')
  const options = { dateStyle: 'long', timeStyle: 'medium', timeZone: 'UTC' } as const
  const wallMs = Date.UTC(2023, 11, 31, 21, 3, 4)
  assert.equal(formatLocalized(ms, 'America/New_York', 'en'), new Intl.DateTimeFormat('en', options).format(wallMs))
})

test('the documented input forms resolve strictly and explicit offsets take precedence', () => {
  assert.deepEqual(parseDateInput('1970/01/01', 'America/New_York'), { ms: 18_000_000, zone: 'America/New_York' })
  assert.deepEqual(parseDateInput('1970-01-01T05:45:00.1+05:45', 'America/New_York'), { ms: 100, zone: 'UTC+05:45' })
  assert.equal(parseDateInput('1969-12-31T23:59:59.999Z', 'Asia/Shanghai').ms, -1)
  assert.equal(parseDateInput('2000/02/29 03:04:05.01', 'UTC').ms, Date.UTC(2000, 1, 29, 3, 4, 5, 10))
  assert.equal(detectInputZone('1970-01-01T00:00-00:00'), 'UTC')
  assert.equal(detectInputZone('1970-02-30T00:00+01:00'), undefined)
  assert.equal(detectInputZone('1970-01-01'), undefined)
  for (const text of ['2025-02-29', '2024/02-01', '01/02/2024', '2024-01-01 24:00', '2024-01-01T00:00:60Z', '2024-01-01T00:00:00.1234Z', '2024-01-01T00:00+15:75']) {
    assert.throws(() => parseDateInput(text, 'UTC'), failsWith('invalid-date'), text)
  }
  assert.throws(() => parseDateInput('2024-01-01', 'Bogus/Area'), failsWith('invalid-zone'))
})

test('a skipped wall clock is rejected and a repeated one can be resolved to either instant', () => {
  assert.throws(() => parseDateInput('2024-03-10 02:30', 'America/New_York'), failsWith('nonexistent-time'))
  const repeated = '2024-11-03 01:30'
  assert.throws(() => parseDateInput(repeated, 'America/New_York'), (error: unknown) => {
    assert.ok(error instanceof DateTimeError)
    assert.equal(error.code, 'ambiguous-time')
    assert.deepEqual(error.offsets, ['-04:00', '-05:00'])
    return true
  })
  assert.equal(parseDateInput(repeated, 'America/New_York', '-04:00').ms, Date.UTC(2024, 10, 3, 5, 30))
  assert.equal(parseDateInput(repeated, 'America/New_York', '-05:00').ms, Date.UTC(2024, 10, 3, 6, 30))
  assert.throws(() => parseDateInput('2024-10-06 02:10', 'Australia/Lord_Howe'), failsWith('nonexistent-time'))
})

test('only unambiguous units are inferred and range checks preserve negative timestamps', () => {
  assert.equal(parseTimestamp('1700000000', 'auto'), 1_700_000_000_000)
  assert.equal(parseTimestamp('-1700000000001', 'auto'), -1_700_000_000_001)
  assert.equal(parseTimestamp('0', 'seconds'), 0)
  assert.equal(parseTimestamp('-1', 'milliseconds'), -1)
  assert.equal(unixSeconds(-1), -1)
  assert.throws(() => parseTimestamp('0', 'auto'), failsWith('ambiguous-unit'))
  for (const text of ['', '1.5', '0x10', '1e3', '9007199254740992', '8640000000000001']) {
    assert.throws(() => parseTimestamp(text, 'milliseconds'), failsWith('invalid-timestamp'))
  }
})

test('format patterns validate the entire token run and preserve quoted or escaped text', () => {
  const ms = Date.UTC(2024, 1, 29, 20, 1, 2, 34)
  assert.equal(formatDateTime(ms, 'Asia/Kathmandu', ISO_PATTERN), '2024-03-01T01:46:02.034+05:45')
  assert.equal(formatDateTime(ms, 'UTC', ISO_PATTERN), '2024-02-29T20:01:02.034Z')
  for (const year of ['0000', '0001', '-000001', '+010000']) {
    const text = `${year}-01-01T00:00:00.000Z`
    assert.equal(formatDateTime(Date.parse(text), 'UTC', ISO_PATTERN), text)
  }
  assert.equal(formatDateTime(ms, 'UTC', "yyyy'年'MM'月'dd HH''mm"), "2024年02月29 20'01")
  for (const pattern of ['', '  ', "'only text'", 'YYYY-MM-DD', 'yyyy MMM', "yyyy-'unterminated", 'HH:mm:ss SSSS']) {
    assert.equal(validateFormat(pattern), false)
    assert.throws(() => formatDateTime(ms, 'UTC', pattern), failsWith('invalid-format'))
  }
})
