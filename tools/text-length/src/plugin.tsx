import { useDeferredValue, useMemo, useState } from 'react'
import { defineTool, useHost, type HostAPI } from '@sloppy/tools-dev-sdk'
import { Field, Textarea, ToolHeader } from '@sloppy/ui-sdk'

import manifest from '../tool.json'
import { measureText } from './metrics'
import './tool.css'

const labels = {
  'zh-CN': {
    input: '输入文本',
    placeholder: '输入或粘贴文本以查看统计…',
    result: '统计结果',
    characters: '可见字符',
    codePoints: 'Unicode 码点',
    codeUnits: 'UTF-16 单元',
    bytes: 'UTF-8 字节',
    lines: '行数',
  },
  en: {
    input: 'Input text',
    placeholder: 'Type or paste text to see its length…',
    result: 'Text statistics',
    characters: 'Visible characters',
    codePoints: 'Unicode code points',
    codeUnits: 'UTF-16 units',
    bytes: 'UTF-8 bytes',
    lines: 'Lines',
  },
}

const metricKeys = ['characters', 'bytes', 'lines', 'codePoints', 'codeUnits'] as const

function TextLengthPage({ host }: { host: HostAPI }) {
  const { locale } = useHost(host)
  const t = labels[locale]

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
        <Field label={t.input}>
          <Textarea
            rows={8}
            value={text}
            aria-label={t.input}
            placeholder={t.placeholder}
            onChange={event => setText(event.target.value)}
          />
        </Field>
      </section>

      <dl className="length-results" aria-label={t.result} aria-live="polite">
        {metricKeys.map(key => (
          <div key={key} className="length-metric">
            <dt>{t[key]}</dt>
            <dd>{number.format(metrics[key])}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

export default defineTool({ pages: { '': TextLengthPage } })
