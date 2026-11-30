import { CopyButton, Field, Textarea } from '@sloppy/ui-sdk'
import { useHostUI } from '@sloppy/tools-dev-sdk'
import { useI18n } from './lang'
import type { HashResult } from './jobs'

export function Result({ result, label }: { result: HashResult | null; label: string }) {
  const { t, locale } = useI18n()
  const { toast } = useHostUI()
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
        <Textarea
          autoSize={{ minRows: 3, maxRows: 8 }}
          readOnly
          value={result.value}
          aria-label={label}
          spellCheck={false}
        />
      </Field>
      <CopyButton
        value={result.value}
        locale={locale}
        onCopyResult={(ok) => {
          if (ok) toast.success(t('copied'))
          else toast.error(t('copyFailed'))
        }}
      />
    </div>
  )
}
