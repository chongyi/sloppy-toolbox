import { Binary, Blocks, CalendarClock, Check, Clipboard, Fingerprint, House, ScanText } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'

import { Button } from './components/button'
import { messages, type UILocale } from './lang'

export { Button, type ButtonProps } from './components/button'
export { Input } from './components/input'
export { Textarea, type TextareaProps } from './components/textarea'
export {
  Select,
  type SelectProps,
  type SelectOption,
  type SelectOptionGroup,
  type SelectLabels,
} from './controls/select'
export { Tabs, type TabsProps, type TabItem } from './controls/tabs'
export { Tooltip, type TooltipProps } from './controls/tooltip'
export { Popover, type PopoverProps } from './controls/popover'
export { Slider, type SliderProps } from './controls/slider'
export { Switch, type SwitchProps } from './controls/switch'
export { Progress } from './components/progress'
export * from './components/button-group'
export * from './components/input-group'
export * from './components/sheet'
export * from './components/sidebar'
export { ToolPage, ResponsiveGrid } from './components/layout'
export * from './components/dropdown-menu'
export { cn } from './lib/utils'
export * from './form'

const icons = { home: House, base64: Binary, text: ScanText, hash: Fingerprint, 'date-time': CalendarClock }

/** 显示工具清单指定的装饰图标，未识别的名称使用通用工具图标。 */
export function ToolIcon({ name, size = 20 }: { name: string; size?: number }) {
  const Icon = Object.hasOwn(icons, name) ? icons[name as keyof typeof icons] : Blocks
  return <Icon aria-hidden="true" size={size} strokeWidth={1.75} />
}

/** 展示工具页面的一级标题、清单图标及可选说明。文案由页面按当前语言传入。 */
export function ToolHeader({
  icon,
  title,
  description,
}: {
  icon: string
  title: string
  description?: string
}) {
  return (
    <header className="tool-header">
      <span className="ui-tool-icon" data-tool={icon}>
        <ToolIcon name={icon} size={25} />
      </span>
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
    </header>
  )
}

/** 将字段标题与子级表单控件放进同一个 label，点击标题即可聚焦控件。 */
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="ui-field">
      <span className="ui-field-label">{label}</span>
      {children}
    </label>
  )
}

/** 复制当前文本，并用指定语言提示复制结果。文本为空时禁用按钮。 */
export function CopyButton({
  value,
  locale,
  onCopyResult,
}: {
  value: string
  locale: UILocale
  onCopyResult?: (ok: boolean) => void
}) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle')
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => {
    setStatus('idle')
    return () => clearTimeout(timer.current)
  }, [value])

  async function copy() {
    let copied = false
    try {
      await navigator.clipboard.writeText(value)
      copied = true
    } catch {
      // Clipboard permissions may be denied by the browser.
    }
    if (onCopyResult) {
      onCopyResult(copied)
      return
    }
    setStatus(copied ? 'copied' : 'failed')

    clearTimeout(timer.current)
    timer.current = setTimeout(() => setStatus('idle'), 2300)
  }

  const text = (messages[locale] ?? messages['zh-CN']).copy

  return (
    <Button variant="outline" size="sm" onClick={copy} disabled={!value}>
      {status === 'copied' ? <Check aria-hidden="true" /> : <Clipboard aria-hidden="true" />}
      <span aria-live="polite">{text[status]}</span>
    </Button>
  )
}
