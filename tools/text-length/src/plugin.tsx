import { useDeferredValue, useMemo, useState } from 'react'
import { defineTool } from '@sloppy/tools-dev-sdk'
import { Field, Textarea, ToolHeader } from '@sloppy/ui-sdk'

import manifest from '../tool.json'
import { useI18n } from './lang'
import { measureText } from './metrics'
import './tool.css'

const metricKeys = ['characters', 'bytes', 'lines', 'codePoints', 'codeUnits'] as const

function TextLengthPage() {
  const { locale, t } = useI18n()

  const [text, setText] = useState('')

  const deferredText = useDeferredValue(text)
  const metrics = useMemo(() => measureText(deferredText), [deferredText])
  const number = useMemo(() => new Intl.NumberFormat(locale), [locale])

  return (
    <div className="tool-page length-tool">
      <ToolHeader
        icon="text"
        title={manifest.name[locale]}
        description={manifest.description[locale]}
      />

      <section className="length-input">
        <Field label={t('input')}>
          <Textarea
            rows={8}
            value={text}
            aria-label={t('input')}
            placeholder={t('placeholder')}
            onChange={event => setText(event.target.value)}
          />
        </Field>
      </section>

      <dl className="length-results" aria-label={t('result')} aria-live="polite">
        {metricKeys.map(key => (
          <div key={key} className="length-metric">
            <dt>{t(key)}</dt>
            <dd>{number.format(metrics[key])}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

export default defineTool({ pages: { '': TextLengthPage } })
