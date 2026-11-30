import { useState } from 'react'
import { useToolState } from '@sloppy/tools-dev-sdk'
import { Button, Field, Textarea } from '@sloppy/ui-sdk'
import { algorithms, type Algorithm } from '../jobs'
import { Result } from '../Result'
import { useI18n } from '../lang'
import { useHashJob } from '../use-hash-job'

export function DigestPage() {
  const { t } = useI18n()

  const [text, setText] = useState('')
  const [algorithm, setAlgorithm] = useToolState<Algorithm>('format', 'SHA-256')

  const job = useHashJob()

  return (
    <form
      className="hash-panel"
      onSubmit={event => {
        event.preventDefault()
        job.run({ type: 'digest', algorithm, text })
      }}
    >
      <Field label={t('algorithm')}>
        <select
          value={algorithm}
          onChange={event => {
            setAlgorithm(event.target.value as Algorithm)
            job.clear()
          }}
        >
          {algorithms.map(name => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </Field>

      <Field label={t('input')}>
        <Textarea
          rows={6}
          aria-label={t('input')}
          value={text}
          placeholder={t('placeholder')}
          onChange={event => {
            setText(event.target.value)
            job.clear()
          }}
          spellCheck={false}
        />
      </Field>

      <div className="hash-actions">
        <Button type="submit" disabled={job.pending}>
          {job.pending ? t('pending') : t('calculate')}
        </Button>
        {job.pending && (
          <Button variant="outline" onClick={job.clear}>
            {t('cancel')}
          </Button>
        )}
      </div>

      <Result result={job.result} label={t('output')} />
    </form>
  )
}
