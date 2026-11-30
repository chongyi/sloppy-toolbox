import { Slider as Root, type SliderProps as RootProps } from '../components/slider'

type Range = [number, number]
type Base = Omit<RootProps, 'value' | 'defaultValue' | 'onValueChange' | 'onChange'>
export type SliderProps = Base &
  (
    | { range?: false; value?: number; defaultValue?: number; onChange?: (value: number) => void }
    | { range: true; value?: Range; defaultValue?: Range; onChange?: (value: Range) => void }
  )
export function Slider(props: SliderProps) {
  if (props.range) {
    const { value, defaultValue, onChange, range, ...rest } = props
    return (
      <Root
        {...rest}
        value={value}
        defaultValue={defaultValue ?? [rest.min ?? 0, rest.max ?? 100]}
        onValueChange={([low, high]) => onChange?.([low, high])}
      />
    )
  }
  const { value, defaultValue, onChange, range, ...rest } = props
  return (
    <Root
      {...rest}
      value={value === undefined ? undefined : [value]}
      defaultValue={[defaultValue ?? rest.min ?? 0]}
      onValueChange={([current]) => onChange?.(current)}
    />
  )
}
