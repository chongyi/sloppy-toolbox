import { useState } from 'react'
import { useToolHost, useToolState } from '@sloppy/tools-dev-sdk'
import { Button, CopyButton, Field, Textarea, ToolHeader } from '@sloppy/ui-sdk'

import { decodeText, encodeText, type Alphabet, type DecodeResult } from '../codec'
import { useI18n } from '../lang'

import '../tool.css'

export default function Base64Page() {
  const { tool } = useToolHost()
  const { locale, t } = useI18n()

  const [mode, setMode] = useState<'encode' | 'decode'>('encode')
  const [alphabet, setAlphabet] = useToolState<Alphabet>('format', 'standard')
  const [input, setInput] = useState('')
  const [result, setResult] = useState<DecodeResult | null>(null)

  const output = result && 'value' in result ? result.value : ''
  const encoding = mode === 'encode'

  function switchMode(next: typeof mode) {
    if (mode === next) return

    // 切换方向时可直接反向转换上一次成功的结果。
    if (result && 'value' in result) setInput(result.value)
    setResult(null)
    setMode(next)
  }

  return (
    <div className="tool-page base64-tool">
      <ToolHeader
        icon={tool.icon}
        title={tool.name[locale]}
        description={tool.description[locale]}
      />

      <section className="base64-panel">
        <div className="base64-controls">
          <div className="base64-switch">
            {(['encode', 'decode'] as const).map(value => (
              <button
                key={value}
                type="button"
                aria-pressed={mode === value}
                onClick={() => switchMode(value)}
              >
                {t(value)}
              </button>
            ))}
          </div>
          <label className="base64-alphabet">
            {t('alphabet')}
            <select
              value={alphabet}
              onChange={event => {
                setAlphabet(event.target.value as Alphabet)
                setResult(null)
              }}
            >
              <option value="standard">{t('standard')}</option>
              <option value="url">Base64URL</option>
            </select>
          </label>
        </div>

        <Field label={t(encoding ? 'text' : 'encoded')}>
          <Textarea
            aria-label={t(encoding ? 'text' : 'encoded')}
            rows={6}
            value={input}
            placeholder={t(encoding ? 'enterText' : 'enterCode')}
            spellCheck={false}
            onChange={event => {
              setInput(event.target.value)
              setResult(null)
            }}
          />
        </Field>

        <div>
          <Button
            onClick={() =>
              setResult(
                encoding ? { value: encodeText(input, alphabet) } : decodeText(input, alphabet),
              )
            }
          >
            {t(encoding ? 'encodeAction' : 'decodeAction')}
          </Button>
        </div>

        {result && 'error' in result && (
          <p className="base64-error" role="alert">
            {t(result.error)}
          </p>
        )}

        <Field label={t('result')}>
          <Textarea aria-label={t('result')} rows={5} value={output} readOnly spellCheck={false} />
        </Field>
        <div className="base64-copy">
          <CopyButton value={output} locale={locale} />
        </div>
      </section>
    </div>
  )
}
