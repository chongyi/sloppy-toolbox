import { useContext, type ComponentProps, type ReactNode } from 'react'
import {
  useFormContext,
  useWatch,
  type ControllerRenderProps,
  type FieldError,
  type FieldPath,
  type FieldValues,
  type UseControllerProps,
  type UseFormReturn,
} from 'react-hook-form'
import {
  FormField as BoundField,
  FormItem as FieldItem,
  FormDescription,
  FormLabel,
  FormMessage,
  useFormField,
} from './components/form'
import { Input } from './components/input'
import { Textarea } from './components/textarea'
import { Select } from './controls/select'
import { Slider } from './controls/slider'
import { Switch } from './controls/switch'
import { FormLocale } from './form-locale'

type FieldContext<T extends FieldValues> = {
  field: ControllerRenderProps<T> & {
    id: string
    'aria-invalid': boolean
    'aria-describedby'?: string
    'aria-labelledby': string
  }
  form: UseFormReturn<T>
  error?: FieldError
}

type Common<T extends FieldValues> = {
  name: FieldPath<T>
  label: ReactNode
  description?: ReactNode
  rules?: UseControllerProps<T>['rules']
  disabled?: boolean
  when?: (values: T) => boolean
  className?: string
  /** 传入错误消息键时，可随当前界面语言即时格式化消息。 */
  formatError?: (error: FieldError) => ReactNode
  onValueChange?: (value: FieldContext<T>['field']['value']) => void
}

type TextOptions = Pick<
  ComponentProps<'input'>,
  'placeholder' | 'autoComplete' | 'maxLength' | 'minLength' | 'spellCheck' | 'readOnly'
>
type TextareaOptions = Pick<
  ComponentProps<typeof Textarea>,
  'placeholder' | 'rows' | 'autoSize' | 'maxLength' | 'spellCheck' | 'readOnly'
>
type SelectOptions = Pick<
  ComponentProps<typeof Select>,
  'options' | 'showSearch' | 'allowClear' | 'placeholder' | 'labels'
> & { multiple?: boolean }
type SliderOptions = Pick<ComponentProps<typeof Slider>, 'min' | 'max' | 'step'> & {
  range?: boolean
}
type CustomField<T extends FieldValues> = { render: (context: FieldContext<T>) => ReactNode }

type Definition<T extends FieldValues> =
  | ({ type: 'text' | 'password' } & TextOptions)
  | ({ type: 'textarea' } & TextareaOptions)
  | ({ type: 'select' } & SelectOptions)
  | ({ type: 'slider' } & SliderOptions)
  | { type: 'switch' }
  | ({ type: 'custom' } & CustomField<T>)

export type FormFieldSchema<T extends FieldValues = FieldValues> = Common<T> & Definition<T>
export type FormItemProps<T extends FieldValues = FieldValues> = Common<T> & CustomField<T>

function FieldControl<T extends FieldValues>({
  schema,
  context,
}: {
  schema: FormFieldSchema<T>
  context: FieldContext<T>
}) {
  const { field } = context
  const { value, onChange, ...binding } = field
  const rule = schema.rules?.required
  const required = typeof rule === 'object' ? Boolean(rule.value) : Boolean(rule)
  switch (schema.type) {
    case 'text':
    case 'password':
      return (
        <Input
          {...binding}
          required={required}
          type={schema.type}
          value={value ?? ''}
          onChange={event => onChange(event.target.value)}
          placeholder={schema.placeholder}
          autoComplete={schema.autoComplete}
          maxLength={schema.maxLength}
          minLength={schema.minLength}
          spellCheck={schema.spellCheck}
          readOnly={schema.readOnly}
        />
      )
    case 'textarea':
      return (
        <Textarea
          {...binding}
          required={required}
          value={value ?? ''}
          onChange={event => onChange(event.target.value)}
          placeholder={schema.placeholder}
          rows={schema.rows}
          autoSize={schema.autoSize}
          maxLength={schema.maxLength}
          spellCheck={schema.spellCheck}
          readOnly={schema.readOnly}
        />
      )
    case 'select': {
      const props = {
        ...binding,
        required,
        options: schema.options,
        showSearch: schema.showSearch,
        allowClear: schema.allowClear,
        placeholder: schema.placeholder,
        labels: schema.labels,
      }
      if (schema.multiple)
        return <Select {...props} multiple value={value ?? []} onChange={onChange} />
      return (
        <Select {...props} value={value ?? undefined} onChange={next => onChange(next ?? null)} />
      )
    }
    case 'switch':
      return (
        <Switch {...binding} required={required} checked={Boolean(value)} onChange={onChange} />
      )
    case 'slider': {
      const props = {
        ...binding,
        min: schema.min,
        max: schema.max,
        step: schema.step,
        ref: (node: HTMLSpanElement | null) =>
          field.ref(node?.querySelector('[role="slider"]') ?? null),
      }
      if (schema.range) return <Slider {...props} range value={value} onChange={onChange} />
      return <Slider {...props} value={value} onChange={onChange} />
    }
    case 'custom':
      return schema.render(context)
  }
}

function FieldBody<T extends FieldValues>({
  schema,
  field,
}: {
  schema: FormFieldSchema<T>
  field: ControllerRenderProps<T>
}) {
  const form = useFormContext<T>()
  const locale = useContext(FormLocale)
  const {
    formItemId: id,
    formLabelId: labelId,
    formDescriptionId: hintId,
    formMessageId: errorId,
    ...fieldState
  } = useFormField()
  const ids = [schema.description && hintId, fieldState.invalid && errorId]
    .filter(Boolean)
    .join(' ')
  const context: FieldContext<T> = {
    form,
    error: fieldState.error,
    field: {
      ...field,
      id,
      'aria-labelledby': labelId,
      'aria-invalid': fieldState.invalid,
      'aria-describedby': ids || undefined,
      onChange(value) {
        field.onChange(value)
        schema.onValueChange?.(form.getValues(schema.name))
      },
    },
  }
  function errorMessage(error: FieldError) {
    if (schema.formatError) return schema.formatError(error)
    // 语言切换会改变规则文案，即使字段值没有变化。
    const rule = schema.rules?.[error.type as keyof typeof schema.rules]
    if (typeof rule === 'string') return rule
    if (rule && typeof rule === 'object' && 'message' in rule && typeof rule.message === 'string')
      return rule.message
    if (error.message) return error.message
    if (error.type === 'required')
      return locale === 'en' ? 'This field is required.' : '请填写此项。'
    return locale === 'en' ? 'Check this value.' : '请检查此项。'
  }
  return (
    <>
      <FormLabel>{schema.label}</FormLabel>
      <FieldControl schema={schema} context={context} />
      {schema.description && <FormDescription>{schema.description}</FormDescription>}
      {fieldState.error && <FormMessage>{errorMessage(fieldState.error)}</FormMessage>}
    </>
  )
}

// 默认显示的滑块位置、开关状态等也应成为未编辑表单的提交值。
function initialFieldValue<T extends FieldValues>(schema: FormFieldSchema<T>) {
  switch (schema.type) {
    case 'slider':
      return schema.range ? [schema.min ?? 0, schema.max ?? 100] : (schema.min ?? 0)
    case 'select':
      return schema.multiple ? [] : null
    case 'switch':
      return false
    case 'custom':
      return undefined
    default:
      return ''
  }
}

function RegisteredField<T extends FieldValues>({ schema }: { schema: FormFieldSchema<T> }) {
  const form = useFormContext<T>()
  return (
    <BoundField
      control={form.control}
      name={schema.name}
      defaultValue={initialFieldValue(schema) as UseControllerProps<T>['defaultValue']}
      rules={schema.rules}
      disabled={schema.disabled}
      render={({ field }) => (
        <FieldItem className={schema.className}>
          <FieldBody schema={schema} field={field} />
        </FieldItem>
      )}
    />
  )
}

function ConditionalField<T extends FieldValues>({ schema }: { schema: FormFieldSchema<T> }) {
  const form = useFormContext<T>()
  useWatch({ control: form.control })
  return schema.when!(form.getValues()) ? <RegisteredField schema={schema} /> : null
}

export function FormField<T extends FieldValues>(schema: FormFieldSchema<T>) {
  return schema.when ? <ConditionalField schema={schema} /> : <RegisteredField schema={schema} />
}

export function FormText<T extends FieldValues>(props: Common<T> & TextOptions) {
  return <FormField<T> {...props} type="text" />
}
export function FormPassword<T extends FieldValues>(props: Common<T> & TextOptions) {
  return <FormField<T> {...props} type="password" />
}
export function FormTextarea<T extends FieldValues>(props: Common<T> & TextareaOptions) {
  return <FormField<T> {...props} type="textarea" />
}
export function FormSelect<T extends FieldValues>(props: Common<T> & SelectOptions) {
  return <FormField<T> {...props} type="select" />
}
export function FormSwitch<T extends FieldValues>(props: Common<T>) {
  return <FormField<T> {...props} type="switch" />
}
export function FormSlider<T extends FieldValues>(props: Common<T> & SliderOptions) {
  return <FormField<T> {...props} type="slider" />
}
export function FormItem<T extends FieldValues>(props: FormItemProps<T>) {
  return <FormField<T> {...props} type="custom" />
}
