import {
  forwardRef,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  type TextareaHTMLAttributes,
} from 'react'
import { cn } from '../lib/utils'

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  autoSize?: boolean | { minRows?: number; maxRows?: number }
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { className, autoSize, value, defaultValue, rows, ...props },
  ref,
) {
  const element = useRef<HTMLTextAreaElement>(null)
  useImperativeHandle(ref, () => element.current!, [])
  const minRows = Math.max(
    1,
    (typeof autoSize === 'object' ? autoSize.minRows : undefined) ?? rows ?? 1,
  )
  const maxRows = Math.max(
    minRows,
    (typeof autoSize === 'object' ? autoSize.maxRows : undefined) ?? Infinity,
  )
  const enabled = !!autoSize

  useLayoutEffect(() => {
    const node = element.current
    if (!enabled || !node) return
    const { height, minHeight, maxHeight, overflowY, resize } = node.style
    function measure() {
      if (!node) return
      const css = getComputedStyle(node)
      const line = parseFloat(css.lineHeight) || parseFloat(css.fontSize) * 1.5
      const edges =
        parseFloat(css.paddingTop) +
        parseFloat(css.paddingBottom) +
        parseFloat(css.borderTopWidth) +
        parseFloat(css.borderBottomWidth)
      const min = minRows * line + edges
      const max = maxRows * line + edges
      node.style.minHeight = '0'
      node.style.maxHeight = 'none'
      node.style.height = '0'
      const content =
        node.scrollHeight + parseFloat(css.borderTopWidth) + parseFloat(css.borderBottomWidth)
      node.style.height = Math.ceil(Math.max(min, Math.min(max, content))) + 'px'
      node.style.overflowY = content > max ? 'auto' : 'hidden'
      node.style.resize = 'none'
    }
    measure()
    let previousWidth = node.clientWidth
    const observer = new ResizeObserver(() => {
      if (node.clientWidth === previousWidth) return
      previousWidth = node.clientWidth
      measure()
    })
    observer.observe(node)
    node.addEventListener('input', measure)
    return () => {
      observer.disconnect()
      node.removeEventListener('input', measure)
      Object.assign(node.style, { height, minHeight, maxHeight, overflowY, resize })
    }
  }, [enabled, minRows, maxRows, value, defaultValue, className])

  return (
    <textarea
      {...props}
      rows={rows}
      value={value}
      defaultValue={defaultValue}
      ref={element}
      data-slot="textarea"
      className={cn('ui-textarea', className)}
    />
  )
})
