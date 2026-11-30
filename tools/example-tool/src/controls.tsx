import { useState } from 'react'
import { Link, useHostUI, useParams, useToolState } from '@sloppy/tools-dev-sdk'
import { Button, Form, Progress, type FormFieldSchema } from '@sloppy/ui-sdk'
import { useI18n } from './i18n'

type Format = string | number
interface Preset {
  name: string
  formats: Format[]
  advanced: boolean
  note: string
  limit: number
}

function useFormatOptions() {
  const { t } = useI18n()
  return [
    {
      label: t('formats'),
      options: [
        { label: t('numberZero'), value: 0 },
        { label: t('stringZero'), value: '0' },
        { label: 'UTF-8', value: 'utf8' },
      ],
    },
  ]
}

function PresetEditor({
  preset,
  save,
  discard,
}: {
  preset: Preset
  save: (preset: Preset) => void
  discard: () => Promise<void>
}) {
  const { t, locale } = useI18n()
  const { presetId } = useParams()
  const [count] = useToolState('count', 0)
  const options = useFormatOptions()
  return (
    <Form<Preset>
      initialValues={preset}
      locale={locale}
      onFinish={save}
      actions={
        <div className="tool-actions">
          <Button type="submit">{t('save')}</Button>
          <Button variant="outline" onClick={discard}>
            {t('discard')}
          </Button>
        </div>
      }
    >
      <p>
        {t('item', { id: presetId ?? 'default' })} · {t('sessionCount', { count })}
      </p>
      <Form.Text name="name" label={t('name')} rules={{ required: t('nameRequired') }} />
      <Form.Select
        name="formats"
        label={t('chooseFormat')}
        options={options}
        multiple
        showSearch
        allowClear
        placeholder={t('selectHint')}
      />
    </Form>
  )
}

export function ControlsPage() {
  const { t, locale } = useI18n()
  const { dialog, toast } = useHostUI()
  const form = Form.useForm<Preset>({
    defaultValues: { name: '', formats: [], advanced: false, note: '', limit: 5 },
  })
  const [saved, setSaved] = useState<Preset>()
  const [selection, setSelection] = useState<Format[]>([])
  const options = useFormatOptions()

  async function editPreset() {
    const preset = form.getValues()
    const result = await dialog.open<Preset>({
      title: t('editPreset'),
      render: ({ submit, cancel, dialog }) => (
        <PresetEditor
          preset={preset}
          save={submit}
          discard={async () => {
            if (await dialog.confirm({ title: t('discardConfirm') })) cancel()
          }}
        />
      ),
    })
    if (result.status === 'submitted') {
      form.reset(result.value)
      setSaved(result.value)
      toast.success(t('saved', { name: result.value.name }))
    }
  }

  const fields: FormFieldSchema<{ formats: Format[] }>[] = [
    {
      type: 'select',
      name: 'formats',
      label: t('chooseFormat'),
      options,
      multiple: true,
      showSearch: true,
      allowClear: true,
      placeholder: t('selectHint'),
      rules: { required: t('formatRequired') },
    },
  ]

  return (
    <>
      <section className="tool-panel grid gap-3" aria-label={t('settings')}>
        <h2>{t('settings')}</h2>
        <Form
          form={form}
          locale={locale}
          submitLabel={t('save')}
          onFinish={values => {
            setSaved(values)
            toast.success(t('saved', { name: values.name }))
          }}
        >
          <Form.Text name="name" label={t('name')} rules={{ required: t('nameRequired') }} />
          <Form.Switch name="advanced" label={t('advanced')} />
          <Form.Slider name="limit" label={t('limit')} min={1} max={20} />
          <Form.Textarea<Preset>
            name="note"
            label={t('note')}
            when={values => values.advanced}
            autoSize
          />
        </Form>
        <Button className="justify-self-start" variant="outline" onClick={editPreset}>
          {t('editPreset')}
        </Button>
        {saved && (
          <output>
            {saved.name} · {t('limit')} {saved.limit}
            {saved.advanced && saved.note && ' · ' + saved.note}
          </output>
        )}
      </section>

      <section className="tool-panel grid gap-3" aria-label={t('output')}>
        <h2>{t('output')}</h2>
        <Form
          locale={locale}
          fields={fields}
          initialValues={{ formats: [] as Format[] }}
          submitLabel={t('preview')}
          onFinish={async values => {
            const notification = toast.loading(t('generating'))
            if (await dialog.confirm({ title: t('confirmPreview') })) {
              setSelection(values.formats)
              notification.update({ type: 'success', message: t('generated') })
            } else {
              notification.dismiss()
            }
          }}
        />
        <output aria-label={t('typedValues')}>{JSON.stringify(selection)}</output>
        <Progress aria-label={t('chooseFormat')} value={selection.length} max={3} />
      </section>
      <Link className="w-fit text-primary underline" to="/">
        {t('back')}
      </Link>
    </>
  )
}
