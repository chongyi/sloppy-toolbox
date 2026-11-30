import { useState } from 'react'
import { Button, ButtonGroup, Form } from '@sloppy/ui-sdk'
import type { PasswordAlgorithm } from '../jobs'
import { Result } from '../Result'
import { useI18n } from '../lang'
import { useHashJob } from '../use-hash-job'

type Values = { password: string; encoded: string; algorithm: PasswordAlgorithm }

export function PasswordPage() {
  const { locale, t } = useI18n()
  const [mode, setMode] = useState<'generate' | 'verify'>('generate')
  const form = Form.useForm<Values>({
    defaultValues: { password: '', encoded: '', algorithm: 'Argon2id' },
  })
  const [password, encoded] = form.watch(['password', 'encoded'])
  const job = useHashJob()
  const generating = mode === 'generate'

  function switchMode(next: typeof mode) {
    if (mode === next) return
    if (job.result?.type === 'output') form.setValue('encoded', job.result.value)
    job.clear()
    setMode(next)
  }

  return (
    <div className="hash-panel">
      <Form
        form={form}
        locale={locale}
        submitting={job.pending}
        onCancel={job.clear}
        submitDisabled={!password || (!generating && !encoded.trim())}
        submitLabel={t(generating ? 'create' : 'check')}
        submittingLabel={t('pending')}
        cancelLabel={t('cancel')}
        onFinish={({ password, encoded, algorithm }) =>
          job.run(
            generating
              ? { type: 'generate', algorithm, password }
              : { type: 'verify', password, encoded },
          )
        }
      >
        <ButtonGroup aria-label={t('passwordHash')}>
          {(['generate', 'verify'] as const).map((value) => (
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
        {generating && (
          <Form.Select<Values>
            name="algorithm"
            label={t('algorithm')}
            options={[
              { value: 'Argon2id', label: 'Argon2id' },
              { value: 'bcrypt', label: 'bcrypt' },
            ]}
            onValueChange={job.clear}
          />
        )}
        <Form.Password<Values>
          name="password"
          label={t('password')}
          autoComplete="off"
          rules={{ required: t('empty') }}
          onValueChange={job.clear}
        />
        {!generating && (
          <Form.Textarea<Values>
            name="encoded"
            label={t('encoded')}
            autoSize={{ minRows: 3, maxRows: 8 }}
            spellCheck={false}
            rules={{ validate: (value) => !!value.trim() || t('invalid') }}
            onValueChange={job.clear}
          />
        )}
      </Form>
      <Result result={job.result} label={t('encoded')} />
    </div>
  )
}
