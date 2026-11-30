import type { ComponentProps, ReactNode } from 'react'
import { Tabs as Root, TabsContent, TabsList, TabsTrigger } from '../components/tabs'

export interface TabItem<K extends string = string> {
  key: K
  label: ReactNode
  children?: ReactNode
  disabled?: boolean
}
export interface TabsProps<K extends string = string> extends Omit<
  ComponentProps<typeof Root>,
  'children' | 'onChange' | 'value' | 'defaultValue' | 'onValueChange'
> {
  items: readonly TabItem<K>[]
  activeKey?: K
  defaultActiveKey?: K
  onChange?: (key: K) => void
}
export function Tabs<K extends string>({
  items,
  activeKey,
  defaultActiveKey,
  onChange,
  'aria-label': label,
  'aria-labelledby': labelledBy,
  ...props
}: TabsProps<K>) {
  return (
    <Root
      {...props}
      value={activeKey}
      defaultValue={defaultActiveKey ?? items.find(item => !item.disabled)?.key}
      onValueChange={key => onChange?.(key as K)}
    >
      <TabsList aria-label={label} aria-labelledby={labelledBy}>
        {items.map(item => (
          <TabsTrigger key={item.key} value={item.key} disabled={item.disabled}>
            {item.label}
          </TabsTrigger>
        ))}
      </TabsList>
      {items.map(item => (
        <TabsContent key={item.key} value={item.key}>
          {item.children}
        </TabsContent>
      ))}
    </Root>
  )
}
