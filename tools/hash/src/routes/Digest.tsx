import { useEffect } from 'react'
import { useToolState } from '@sloppy/tools-dev-sdk'
import { Form } from '@sloppy/ui-sdk'
import { algorithms, type Algorithm } from '../jobs'
import { Result } from '../Result'
import { useI18n } from '../lang'
import { useHashJob } from '../use-hash-job'

type Values = { text: string; algorithm: Algorithm }

export function DigestPage() {
  const { locale, t } = useI18n()
  const [algorithm, setAlgorithm] = useToolState<Algorithm>('format', 'SHA-256')
  const form = Form.useForm<Values>({ defaultValues: { text: '', algorithm } })
  const job = useHashJob()
  const clear = job.clear

  useEffect(() => {
    if (form.getValues('algorithm') !== algorithm) {
      form.setValue('algorithm', algorithm)
      clear()
    }
  }, [algorithm, form, clear])

  return (
    <div className="hash-panel">
      <Form
        form={form}
        locale={locale}
        submitting={job.pending}
        onCancel={job.clear}
        submitLabel={t('calculate')}
        submittingLabel={t('pending')}
        cancelLabel={t('cancel')}
        onFinish={(values) => job.run({ type: 'digest', ...values })}
        fields={[
          {
            type: 'select',
            name: 'algorithm',
            label: t('algorithm'),
            options: algorithms.map((value) => ({ value, label: value })),
            onValueChange: (value) => {
              const selected = algorithms.find((item) => item === value)
              if (selected) setAlgorithm(selected)
              job.clear()
            },
          },
          {
            type: 'textarea',
            name: 'text',
            label: t('input'),
            placeholder: t('placeholder'),
            autoSize: { minRows: 5, maxRows: 12 },
            spellCheck: false,
            onValueChange: job.clear,
          },
        ]}
      />
      <Result result={job.result} label={t('output')} />
    </div>
  )
}
