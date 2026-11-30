import { Slot } from '@radix-ui/react-slot'
import { createContext, useContext, useId, type ComponentProps } from 'react'
import {
  Controller,
  FormProvider,
  type ControllerFieldState,
  type ControllerProps,
  type FieldPath,
  type FieldValues,
} from 'react-hook-form'
import { cn } from '../lib/utils'
import '../form.css'

/** 与 shadcn 表单的组合方式一致，FormProvider 可包裹作者自定义的原生 form。 */
export const Form = FormProvider
const FieldContext = createContext<(ControllerFieldState & { name: string }) | null>(null)
const ItemContext = createContext<string | null>(null)

export function FormField<
  T extends FieldValues = FieldValues,
  N extends FieldPath<T> = FieldPath<T>,
>({ render, ...props }: ControllerProps<T, N>) {
  return (
    <Controller
      {...props}
      render={binding => (
        <FieldContext.Provider value={{ name: props.name, ...binding.fieldState }}>
          {render(binding)}
        </FieldContext.Provider>
      )}
    />
  )
}

export function FormItem({ className, ...props }: ComponentProps<'div'>) {
  const id = useId()
  return (
    <ItemContext.Provider value={id}>
      <div data-slot="form-item" {...props} className={cn('ui-form-field', className)} />
    </ItemContext.Provider>
  )
}

export function useFormField() {
  const state = useContext(FieldContext)
  const id = useContext(ItemContext)
  if (!state || !id) throw new Error('A form control must be inside FormField and FormItem.')
  return {
    ...state,
    id,
    formItemId: id + '-control',
    formLabelId: id + '-label',
    formDescriptionId: id + '-description',
    formMessageId: id + '-message',
  }
}

export function FormLabel({ className, ...props }: ComponentProps<'label'>) {
  const { formItemId, formLabelId } = useFormField()
  return (
    <label
      data-slot="form-label"
      id={formLabelId}
      htmlFor={formItemId}
      {...props}
      className={cn('ui-field-label', className)}
    />
  )
}

export function FormControl(props: ComponentProps<typeof Slot>) {
  const { invalid, formItemId, formLabelId, formMessageId, formDescriptionId } = useFormField()
  return (
    <Slot
      data-slot="form-control"
      id={formItemId}
      aria-labelledby={formLabelId}
      aria-describedby={[formDescriptionId, invalid && formMessageId].filter(Boolean).join(' ')}
      aria-invalid={invalid}
      {...props}
    />
  )
}

export function FormDescription({ className, ...props }: ComponentProps<'p'>) {
  const { formDescriptionId } = useFormField()
  return (
    <p
      data-slot="form-description"
      id={formDescriptionId}
      {...props}
      className={cn('ui-form-description', className)}
    />
  )
}

export function FormMessage({ children, className, ...props }: ComponentProps<'p'>) {
  const { error, formMessageId } = useFormField()
  const message = children ?? error?.message
  if (!message) return null
  return (
    <p
      data-slot="form-message"
      id={formMessageId}
      role="alert"
      {...props}
      className={cn('ui-form-error', className)}
    >
      {message}
    </p>
  )
}
