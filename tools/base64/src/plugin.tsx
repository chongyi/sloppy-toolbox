import { useState } from 'react'
import { defineTool, useHost, type HostAPI } from '@sloppy/tools-dev-sdk'
import { Button, CopyButton, Field, Textarea, ToolHeader } from '@sloppy/ui-sdk'

import manifest from '../tool.json'
import { decodeText, encodeText, type Alphabet, type DecodeResult } from './codec'
import './tool.css'

const labels = {
  'zh-CN': {
    encode: '编码',
    decode: '解码',
    alphabet: '编码格式',
    standard: '标准 Base64',
    text: 'UTF-8 文本',
    encoded: 'Base64 编码',
    result: '转换结果',
    enterText: '输入或粘贴要编码的文本…',
    enterCode: '粘贴要解码的 Base64…',
    encodeAction: '编码文本',
    decodeAction: '解码文本',
    'invalid-base64': '输入不符合所选的 Base64 格式，请检查字符和填充。',
    'invalid-utf8': '解码成功，但这些字节无法表示有效的 UTF-8 文本。',
  },
  en: {
    encode: 'Encode',
    decode: 'Decode',
    alphabet: 'Format',
    standard: 'Standard Base64',
    text: 'UTF-8 text',
    encoded: 'Base64 input',
    result: 'Result',
    enterText: 'Enter or paste text to encode…',
    enterCode: 'Paste Base64 to decode…',
    encodeAction: 'Encode text',
    decodeAction: 'Decode text',
    'invalid-base64':
      'The input does not match this Base64 format. Check the characters and padding.',
    'invalid-utf8': 'The decoded bytes do not form valid UTF-8 text.',
  },
}

function Base64Page({ host }: { host: HostAPI }) {
  const { locale } = useHost(host)
  const t = labels[locale]

  const [mode, setMode] = useState<'encode' | 'decode'>('encode')
  const [alphabet, setAlphabet] = useState<Alphabet>('standard')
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
        icon="base64"
        title={manifest.name[locale]}
        description={manifest.description[locale]}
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
                {t[value]}
              </button>
            ))}
          </div>
          <label className="base64-alphabet">
            {t.alphabet}
            <select
              value={alphabet}
              onChange={event => {
                setAlphabet(event.target.value as Alphabet)
                setResult(null)
              }}
            >
              <option value="standard">{t.standard}</option>
              <option value="url">Base64URL</option>
            </select>
          </label>
        </div>

        <Field label={encoding ? t.text : t.encoded}>
          <Textarea
            aria-label={encoding ? t.text : t.encoded}
            rows={6}
            value={input}
            placeholder={encoding ? t.enterText : t.enterCode}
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
            {encoding ? t.encodeAction : t.decodeAction}
          </Button>
        </div>

        {result && 'error' in result && (
          <p className="base64-error" role="alert">
            {t[result.error]}
          </p>
        )}

        <Field label={t.result}>
          <Textarea aria-label={t.result} rows={5} value={output} readOnly spellCheck={false} />
        </Field>
        <div className="base64-copy">
          <CopyButton value={output} locale={locale} />
        </div>
      </section>
    </div>
  )
}

export default defineTool({ pages: { '': Base64Page } })
