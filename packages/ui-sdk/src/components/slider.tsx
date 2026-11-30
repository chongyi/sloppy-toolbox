import * as Radix from '@radix-ui/react-slider'
import type { ComponentProps } from 'react'
import { cn } from '../lib/utils'
import './slider.css'

export const SliderTrack = Radix.Track
export const SliderRange = Radix.Range
export const SliderThumb = Radix.Thumb
export type SliderProps = ComponentProps<typeof Radix.Root> & { thumbLabels?: readonly string[] }
export function Slider({ className, children, thumbLabels, ...props }: SliderProps) {
  const values = props.value ?? props.defaultValue ?? [props.min ?? 0]
  return (
    <Radix.Root {...props} className={cn('stui-slider', className)}>
      {children ?? (
        <>
          <Radix.Track className="stui-slider-track">
            <Radix.Range className="stui-slider-range" />
          </Radix.Track>
          {values.map((_, index) => (
            <Radix.Thumb
              key={index}
              className="stui-slider-thumb"
              aria-label={thumbLabels?.[index] ?? props['aria-label']}
              aria-labelledby={thumbLabels?.[index] ? undefined : props['aria-labelledby']}
              aria-describedby={props['aria-describedby']}
              aria-invalid={props['aria-invalid']}
            />
          ))}
        </>
      )}
    </Radix.Root>
  )
}
