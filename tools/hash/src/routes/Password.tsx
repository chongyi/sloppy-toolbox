import { useState } from 'react'
import { Button, Field, Input, Textarea } from '@sloppy/ui-sdk'
import type { PasswordAlgorithm } from '../jobs'
import { Result } from '../Result'
import { useI18n } from '../lang'
import { useHashJob } from '../use-hash-job'

export function PasswordPage() {
  const { t } = useI18n()

  const [mode, setMode] = useState<'generate' | 'verify'>('generate')
  const [algorithm, setAlgorithm] = useState<PasswordAlgorithm>('Argon2id')
  const [password, setPassword] = useState('')
  const [encoded, setEncoded] = useState('')

  const job = useHashJob()
  const generating = mode === 'generate'

  return (
    <form
      className="hash-panel"
      onSubmit={event => {
        event.preventDefault()
        job.run(
          generating
            ? { type: 'generate', algorithm, password }
            : { type: 'verify', password, encoded },
        )
      }}
    >
      <div className="hash-modes">
        {(['generate', 'verify'] as const).map(value => (
          <button
            type="button"
            key={value}
            aria-pressed={mode === value}
            onClick={() => {
              if (mode === value) return
              if (job.result?.type === 'output') setEncoded(job.result.value)
              setMode(value)
              job.clear()
            }}
          >
            {t(value)}
          </button>
        ))}
      </div>

      {generating && (
        <Field label={t('algorithm')}>
          <select
            value={algorithm}
            onChange={event => {
              setAlgorithm(event.target.value as PasswordAlgorithm)
              job.clear()
            }}
          >
            <option>Argon2id</option>
            <option>bcrypt</option>
          </select>
        </Field>
      )}
      <Field label={t('password')}>
        <Input
          aria-label={t('password')}
          type="password"
          value={password}
          autoComplete="off"
          required
          onChange={event => {
            setPassword(event.target.value)
            job.clear()
          }}
        />
      </Field>

      {!generating && (
        <Field label={t('encoded')}>
          <Textarea
            rows={3}
            aria-label={t('encoded')}
            value={encoded}
            spellCheck={false}
            required
            onChange={event => {
              setEncoded(event.target.value)
              job.clear()
            }}
          />
        </Field>
      )}

      <div className="hash-actions">
        <Button
          type="submit"
          disabled={job.pending || !password || (!generating && !encoded.trim())}
        >
          {job.pending ? t('pending') : generating ? t('create') : t('check')}
        </Button>
        {job.pending && (
          <Button variant="outline" onClick={job.clear}>
            {t('cancel')}
          </Button>
        )}
      </div>

      <Result result={job.result} label={t('encoded')} />
    </form>
  )
}
