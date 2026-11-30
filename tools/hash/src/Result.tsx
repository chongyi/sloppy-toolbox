import { CopyButton, Field, Textarea } from '@sloppy/ui-sdk'
import { useI18n } from './lang'
import type { HashResult } from './jobs'

export function Result({
  result,
  label,
}: {
  result: HashResult | null
  label: string
}) {
  const { t, locale } = useI18n()
  if (!result) return null

  if (result.type === 'error') {
    return (
      <p className="hash-error" role="alert">
        {t(result.code)}
      </p>
    )
  }

  if (result.type === 'verified') {
    return (
      <p className="hash-verdict" role="status" data-matched={result.matches}>
        {result.matches ? t('matched') : t('mismatch')}
      </p>
    )
  }

  return (
    <div className="hash-output">
      <Field label={label}>
        <Textarea rows={3} readOnly value={result.value} aria-label={label} spellCheck={false} />
      </Field>
      <CopyButton value={result.value} locale={locale} />
    </div>
  )
}
