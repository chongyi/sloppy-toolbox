import { useEffect, useState } from 'react'
import { useHostUI, useToolHost, useToolState } from '@sloppy/tools-dev-sdk'
import { Button, ButtonGroup, CopyButton, Field, Form, Textarea, ToolHeader } from '@sloppy/ui-sdk'
import { decodeText, encodeText, type Alphabet, type DecodeResult } from '../codec'
import { useI18n } from '../lang'
import '../tool.css'

type Values = { alphabet: Alphabet; input: string }

export default function Base64Page() {
  const { tool } = useToolHost()
  const { toast } = useHostUI()
  const { locale, t } = useI18n()
  const [mode, setMode] = useState<'encode' | 'decode'>('encode')
  const [alphabet, setAlphabet] = useToolState<Alphabet>('format', 'standard')
  const form = Form.useForm<Values>({ defaultValues: { alphabet, input: '' } })
  const [result, setResult] = useState<DecodeResult | null>(null)
  const output = result && 'value' in result ? result.value : ''
  const encoding = mode === 'encode'

  useEffect(() => {
    if (form.getValues('alphabet') !== alphabet) {
      form.setValue('alphabet', alphabet)
      setResult(null)
    }
  }, [alphabet, form])

  function switchMode(next: typeof mode) {
    if (mode === next) return
    if (result && 'value' in result) form.setValue('input', result.value)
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
        <Form
          form={form}
          locale={locale}
          submitLabel={t(encoding ? 'encodeAction' : 'decodeAction')}
          onFinish={({ input, alphabet }) =>
            setResult(
              encoding ? { value: encodeText(input, alphabet) } : decodeText(input, alphabet),
            )
          }
        >
          <div className="base64-controls">
            <ButtonGroup aria-label={tool.name[locale]}>
              {(['encode', 'decode'] as const).map((value) => (
                <Button
                  key={value}
                  size="sm"
                  variant={mode === value ? 'secondary' : 'outline'}
                  aria-pressed={mode === value}
                  onClick={() => switchMode(value)}
                >
                  {t(value)}
                </Button>
              ))}
            </ButtonGroup>
            <Form.Select<Values>
              name="alphabet"
              label={t('alphabet')}
              options={[
                { value: 'standard', label: t('standard') },
                { value: 'url', label: 'Base64URL' },
              ]}
              onValueChange={(value) => {
                if (value === 'standard' || value === 'url') setAlphabet(value)
                setResult(null)
              }}
            />
          </div>
          <Form.Textarea<Values>
            name="input"
            label={t(encoding ? 'text' : 'encoded')}
            autoSize={{ minRows: 5, maxRows: 12 }}
            placeholder={t(encoding ? 'enterText' : 'enterCode')}
            spellCheck={false}
            onValueChange={() => setResult(null)}
          />
        </Form>
        {result && 'error' in result && (
          <p className="base64-error" role="alert">
            {t(result.error)}
          </p>
        )}
        <Field label={t('result')}>
          <Textarea
            aria-label={t('result')}
            autoSize={{ minRows: 3, maxRows: 10 }}
            value={output}
            readOnly
            spellCheck={false}
          />
        </Field>
        <div className="base64-copy">
          <CopyButton
            value={output}
            locale={locale}
            onCopyResult={(ok) => {
              if (ok) toast.success(t('copied'))
              else toast.error(t('copyFailed'))
            }}
          />
        </div>
      </section>
    </div>
  )
}
