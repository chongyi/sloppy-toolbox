import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import {
  FormProvider,
  useForm,
  useFormState,
  type DefaultValues,
  type FieldValues,
  type SubmitHandler,
  type UseFormReturn,
} from 'react-hook-form'
import { Button } from './components/button'
import { useDocumentLanguage } from './lib/document-language'
import { FormLocale } from './form-locale'
import {
  FormField,
  FormItem,
  FormText,
  FormPassword,
  FormTextarea,
  FormSelect,
  FormSlider,
  FormSwitch,
  type FormFieldSchema,
} from './form-fields'
import './form.css'

export type { FormFieldSchema, FormItemProps } from './form-fields'

type Actions<T extends FieldValues> = { form: UseFormReturn<T>; submitting: boolean }

export interface FormProps<T extends FieldValues> {
  form?: UseFormReturn<T>
  initialValues?: DefaultValues<T>
  fields?: readonly FormFieldSchema<T>[]
  children?: ReactNode
  onFinish: SubmitHandler<T>
  onReset?: () => void
  onCancel?: () => void
  cancelLabel?: string
  onFinishError?: (error: unknown) => void
  /** 外部任务（例如 Web Worker）的忙状态，也可由 onFinish 返回 Promise 自动跟踪。 */
  submitting?: boolean
  submitDisabled?: boolean
  actions?: ReactNode | ((state: Actions<T>) => ReactNode)
  submitLabel?: string
  submittingLabel?: string
  resetLabel?: string
  locale?: 'zh-CN' | 'en'
  className?: string
  id?: string
}

function OwnedForm<T extends FieldValues>(props: FormProps<T>) {
  const form = useForm<T>({ defaultValues: props.initialValues })
  return <BoundForm {...props} form={form} initialValues={undefined} />
}

function BoundForm<T extends FieldValues>({
  form,
  initialValues,
  fields,
  children,
  onFinish,
  onFinishError,
  onReset,
  onCancel,
  cancelLabel,
  submitting = false,
  submitDisabled = false,
  actions,
  submitLabel,
  submittingLabel,
  resetLabel,
  locale,
  className,
  id,
}: FormProps<T> & { form: UseFormReturn<T> }) {
  const { isSubmitting } = useFormState({ control: form.control })
  const locked = useRef(false)
  const [failed, setFailed] = useState(false)
  const busy = submitting || isSubmitting
  const documentLanguage = useDocumentLanguage()
  const activeLocale = locale ?? (documentLanguage.toLowerCase().startsWith('zh') ? 'zh-CN' : 'en')
  const en = activeLocale === 'en'
  const initialized = useRef<UseFormReturn<T> | undefined>(undefined)

  useEffect(() => {
    if (initialized.current === form) return
    initialized.current = form
    if (initialValues) form.reset(initialValues)
  }, [form, initialValues])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (locked.current || busy || submitDisabled) return
    locked.current = true
    setFailed(false)
    try {
      await form.handleSubmit(onFinish)(event)
    } catch (error) {
      setFailed(true)
      onFinishError?.(error)
    } finally {
      locked.current = false
    }
  }

  return (
    <FormProvider {...form}>
      <FormLocale.Provider value={activeLocale}>
        <form
          id={id}
          className={['ui-tool-form', className].filter(Boolean).join(' ')}
          noValidate
          aria-busy={busy || undefined}
          onSubmit={submit}
          onReset={event => {
            event.preventDefault()
            form.reset()
            setFailed(false)
            onReset?.()
          }}
        >
          {fields?.map(field => (
            <FormField<T> {...field} key={field.name} />
          ))}
          {children}
          {failed && (
            <p role="alert" className="ui-form-error">
              {en ? 'Submission failed. Please try again.' : '提交失败，请重试。'}
            </p>
          )}
          {typeof actions === 'function' ? (
            actions({ form, submitting: busy })
          ) : actions !== undefined ? (
            actions
          ) : (
            <div className="tool-actions">
              <Button type="submit" disabled={busy || submitDisabled}>
                {busy
                  ? (submittingLabel ?? (en ? 'Submitting…' : '提交中…'))
                  : (submitLabel ?? (en ? 'Submit' : '提交'))}
              </Button>
              {busy && onCancel && (
                <Button type="button" variant="outline" onClick={onCancel}>
                  {cancelLabel ?? (en ? 'Cancel' : '取消')}
                </Button>
              )}
              {resetLabel && (
                <Button type="reset" variant="outline" disabled={busy}>
                  {resetLabel}
                </Button>
              )}
            </div>
          )}
        </form>
      </FormLocale.Provider>
    </FormProvider>
  )
}

/** 使用 fields 描述字段，或在 children 中组合命名字段与自定义内容。 */
function FormRoot<T extends FieldValues>(props: FormProps<T>) {
  return props.form ? <BoundForm {...props} form={props.form} /> : <OwnedForm {...props} />
}

export const Form = Object.assign(FormRoot, {
  Text: FormText,
  Password: FormPassword,
  Textarea: FormTextarea,
  Select: FormSelect,
  Switch: FormSwitch,
  Slider: FormSlider,
  Item: FormItem,
  useForm,
})
