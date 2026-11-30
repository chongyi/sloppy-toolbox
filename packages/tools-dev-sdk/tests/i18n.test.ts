import assert from 'node:assert/strict'
import test from 'node:test'
import { createToolI18n } from '../src/i18n'

const i18n = createToolI18n({
  defaultLocale: 'en',
  messages: {
    en: { title: 'Codec', action: 'Encode', fallback: 'Default', greeting: '{name} has {count} items, {name}.', empty: 'Empty' },
    fr: { title: 'Codage', action: 'Encoder', empty: '' },
    'fr-CA': { title: 'Encodage' },
    'workspace_custom': { title: 'Personal codec' },
  },
})

test('resolves each message through exact, parent and default locales', () => {
  const { t } = i18n.forLocale('fr-CA')
  assert.equal(t('title'), 'Encodage')
  assert.equal(t('action'), 'Encoder')
  assert.equal(t('fallback'), 'Default')
  assert.equal(t('empty'), '')
  assert.equal(i18n.forLocale('FR-ca').t('title'), 'Encodage')
  assert.equal(i18n.forLocale('ja').t('title'), 'Codec')
})

test('interpolates named arguments and keeps replacement text literal', () => {
  assert.equal(i18n.forLocale('fr').t('greeting', { count: 0, name: '$&' }), '$& has 0 items, $&.')
})

test('formats dates and numbers for the requested locale with native Intl options', () => {
  const { formatDate, formatNumber } = i18n.forLocale('de-DE')
  const options = { style: 'currency', currency: 'EUR' } as const
  assert.equal(formatNumber(1234.5, options), new Intl.NumberFormat('de-DE', options).format(1234.5))
  const date = new Date('2026-12-01T12:34:56Z')
  const dateOptions = { dateStyle: 'long', timeZone: 'UTC' } as const
  assert.equal(formatDate(date, dateOptions), new Intl.DateTimeFormat('de-DE', dateOptions).format(date))
})

test('supports custom dictionary labels and falls back to the default Intl locale', () => {
  const { t, formatNumber } = i18n.forLocale('workspace_custom')
  assert.equal(t('title'), 'Personal codec')
  assert.equal(formatNumber(1234.5), new Intl.NumberFormat('en').format(1234.5))
})

// Typecheck the public contract without invoking deliberately invalid calls at runtime.
function checkMessageTypes(t: ReturnType<typeof i18n.forLocale>['t']) {
  // @ts-expect-error Unknown message key.
  t('typo')
  // @ts-expect-error The default message requires both name and count.
  t('greeting', { name: 'Ada' })
  createToolI18n({
    defaultLocale: 'en',
    // @ts-expect-error A partial translation must still use a key from the default locale.
    messages: { en: { title: 'Codec' }, fr: { tittle: 'Codage' } },
  })
}
