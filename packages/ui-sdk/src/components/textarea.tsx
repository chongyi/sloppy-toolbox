import { forwardRef, type TextareaHTMLAttributes } from 'react'

import { cn } from '../lib/utils'

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement>
>(function Textarea({ className, ...props }, ref) {
  return (
    <textarea ref={ref} data-slot="textarea" className={cn('ui-textarea', className)} {...props} />
  )
})
