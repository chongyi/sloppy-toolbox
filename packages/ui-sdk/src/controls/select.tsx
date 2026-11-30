import { Check, ChevronDown, X } from 'lucide-react'
import {
  useMemo,
  useState,
  useImperativeHandle,
  type AriaAttributes,
  type FocusEventHandler,
  type ReactNode,
  type Ref,
} from 'react'
import { Combobox } from '../components/combobox'
import {
  Select as SelectRoot,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '../components/select'
import { overlayContainer } from '../lib/overlay'
import { useDocumentLanguage } from '../lib/document-language'
import { cn } from '../lib/utils'

type Value = string | number
type Control = HTMLButtonElement | HTMLInputElement
export interface SelectOption<V extends Value = Value> {
  value: V
  label: ReactNode
  disabled?: boolean
  searchText?: string
}
export interface SelectOptionGroup<V extends Value = Value> {
  label: ReactNode
  options: readonly SelectOption<V>[]
}
export interface SelectLabels {
  clear?: string
  search?: string
  empty?: string
  open?: string
  remove?: string
}
interface Shared<V extends Value> extends AriaAttributes {
  id?: string
  name?: string
  ref?: Ref<Control>
  className?: string
  options: readonly (SelectOption<V> | SelectOptionGroup<V>)[]
  placeholder?: string
  disabled?: boolean
  required?: boolean
  showSearch?: boolean
  allowClear?: boolean
  labels?: SelectLabels
  onBlur?: FocusEventHandler<Control>
}
type Single<V extends Value> = {
  multiple?: false
  mode?: 'single'
  value?: V
  defaultValue?: V
  onChange?: (value: V | undefined) => void
}
type Multi<V extends Value> = (
  | { multiple: true; mode?: 'multiple' }
  | { multiple?: true; mode: 'multiple' }
) & { value?: readonly V[]; defaultValue?: readonly V[]; onChange?: (value: V[]) => void }
export type SelectProps<V extends Value = Value> = Shared<V> & (Single<V> | Multi<V>)

// Derive distinct nonempty Radix values even for 0, "0", and the empty string.
const encode = (value: Value) => (typeof value === 'number' ? 'n:' : 's:') + value
const english = {
  clear: 'Clear selection',
  search: 'Search options',
  empty: 'No options',
  open: 'Show options',
  remove: 'Remove',
}
const chinese = {
  clear: '清除选择',
  search: '搜索选项',
  empty: '没有选项',
  open: '显示选项',
  remove: '移除',
}
type Group = { value: number; label?: ReactNode; items: string[] }
function prepare<V extends Value>(options: Shared<V>['options']) {
  const lookup = new Map<string, SelectOption<V>>()
  const groups: Group[] = []
  let ungrouped: Group | undefined
  function add(group: Group, option: SelectOption<V>) {
    const token = encode(option.value)
    lookup.set(token, option)
    group.items.push(token)
  }
  for (const option of options) {
    if ('options' in option) {
      const group = { value: groups.length, label: option.label, items: [] }
      groups.push(group)
      option.options.forEach(item => add(group, item))
      ungrouped = undefined
    } else {
      if (!ungrouped) {
        ungrouped = { value: groups.length, items: [] }
        groups.push(ungrouped)
      }
      add(ungrouped, option)
    }
  }
  return { groups, lookup }
}

export function Select<V extends Value>(props: SelectProps<V>) {
  const {
    options,
    placeholder,
    labels,
    ref,
    id,
    name,
    className,
    required,
    disabled,
    value,
    defaultValue,
    onChange,
    mode,
    multiple,
    allowClear,
    showSearch,
    onBlur,
    ...aria
  } = props
  const isMulti = multiple || mode === 'multiple'
  const [internal, setInternal] = useState<V | readonly V[] | undefined>(defaultValue)
  const current = 'value' in props ? value : internal
  const selected: readonly V[] =
    current === undefined ? [] : typeof current === 'object' ? current : [current]
  const tokens = selected.map(encode)
  const { groups, lookup } = useMemo(() => prepare(options), [options])
  const [control, setControl] = useState<Control | null>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  useImperativeHandle(ref, () => control!, [control])
  const container = overlayContainer(control)
  const local = {
    ...(useDocumentLanguage().toLowerCase().startsWith('zh') ? chinese : english),
    ...labels,
  }
  function text(token: string) {
    const option = lookup.get(token)
    return (
      option?.searchText ??
      String(
        typeof option?.label === 'string' || typeof option?.label === 'number'
          ? option.label
          : (option?.value ?? ''),
      )
    )
  }
  function commit(nextTokens: string | readonly string[] | null) {
    const list =
      nextTokens === null ? [] : typeof nextTokens === 'string' ? [nextTokens] : nextTokens
    const values = list
      .map(token => lookup.get(token)?.value)
      .filter((item): item is V => item !== undefined)
    if (!('value' in props)) setInternal(isMulti ? values : values[0])
    if (props.multiple || props.mode === 'multiple') props.onChange?.(values)
    else props.onChange?.(values[0])
  }

  if (!isMulti && !showSearch)
    return (
      <div className={cn('stui-choice', className)}>
        <SelectRoot
          disabled={disabled}
          required={required}
          value={tokens[0] ?? ''}
          onValueChange={token => {
            if (token) commit(token)
          }}
        >
          <SelectTrigger
            {...aria}
            id={id}
            ref={setControl}
            onBlur={onBlur}
            aria-required={required}
          >
            <SelectValue placeholder={placeholder}>
              {tokens.length ? lookup.get(tokens[0])?.label : undefined}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {groups.map(group => (
              <SelectGroup key={group.value}>
                {group.label != null && <SelectLabel>{group.label}</SelectLabel>}
                {group.items.map(token => (
                  <SelectItem
                    key={token}
                    value={token}
                    textValue={text(token)}
                    disabled={lookup.get(token)?.disabled}
                  >
                    {lookup.get(token)?.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            ))}
            {!lookup.size && <div className="stui-choice-empty">{local.empty}</div>}
          </SelectContent>
        </SelectRoot>
        {allowClear && tokens.length > 0 && (
          <button
            type="button"
            className="stui-choice-clear"
            aria-label={local.clear}
            disabled={disabled}
            onClick={() => {
              commit(null)
              control?.focus()
            }}
          >
            <X size={14} aria-hidden="true" />
          </button>
        )}
        {name &&
          selected.map(item => (
            <input
              key={encode(item)}
              type="hidden"
              name={name}
              value={String(item)}
              disabled={disabled}
            />
          ))}
      </div>
    )

  const input = (
    <Combobox.Input
      {...aria}
      id={id}
      onBlur={onBlur}
      ref={setControl}
      onKeyDown={event => {
        if (open && event.key === 'Escape') setOpen(false)
      }}
      className="stui-combo-input"
      placeholder={placeholder ?? (showSearch ? local.search : local.open)}
      readOnly={!showSearch}
      aria-required={required}
    />
  )
  return (
    <div className={cn('stui-choice', className)}>
      <Combobox.Root<string, boolean>
        items={groups}
        value={isMulti ? tokens : (tokens[0] ?? null)}
        multiple={!!isMulti}
        disabled={disabled}
        required={required}
        modal={false}
        autoHighlight
        open={open}
        onOpenChange={(next, details) => {
          if (isMulti && !next && details.reason === 'item-press') {
            details.cancel()
            setQuery('')
          } else {
            setOpen(next)
            if (!next && isMulti) setQuery('')
          }
        }}
        inputValue={isMulti ? query : undefined}
        onInputValueChange={isMulti ? setQuery : undefined}
        itemToStringLabel={text}
        onValueChange={commit}
        filter={(token, query) =>
          !showSearch || text(token).toLocaleLowerCase().includes(query.toLocaleLowerCase())
        }
      >
        <Combobox.InputGroup className="stui-combo-field">
          {isMulti ? (
            <Combobox.Chips className="stui-combo-chips">
              {tokens.map(token => (
                <Combobox.Chip key={token} className="stui-combo-chip">
                  {lookup.get(token)?.label}
                  <Combobox.ChipRemove aria-label={local.remove + ' ' + text(token)}>
                    <X size={12} aria-hidden="true" />
                  </Combobox.ChipRemove>
                </Combobox.Chip>
              ))}
              {input}
            </Combobox.Chips>
          ) : (
            input
          )}
          {allowClear && (
            <Combobox.Clear className="stui-combo-action" aria-label={local.clear}>
              <X size={14} aria-hidden="true" />
            </Combobox.Clear>
          )}
          <Combobox.Trigger className="stui-combo-action" aria-label={local.open}>
            <ChevronDown size={15} aria-hidden="true" />
          </Combobox.Trigger>
        </Combobox.InputGroup>
        <Combobox.Portal container={container}>
          <Combobox.Positioner sideOffset={4} className="stui-choice-positioner">
            <Combobox.Popup className="stui-choice-popup">
              <Combobox.Empty className="stui-choice-empty">{local.empty}</Combobox.Empty>
              <Combobox.List>
                {(group: Group) => (
                  <Combobox.Group key={group.value} items={group.items}>
                    {group.label != null && (
                      <Combobox.GroupLabel className="stui-choice-label">
                        {group.label}
                      </Combobox.GroupLabel>
                    )}
                    <Combobox.Collection>
                      {(token: string) => (
                        <Combobox.Item
                          key={token}
                          value={token}
                          disabled={lookup.get(token)?.disabled}
                          className="stui-choice-item"
                        >
                          {lookup.get(token)?.label}
                          <Combobox.ItemIndicator>
                            <Check size={15} aria-hidden="true" />
                          </Combobox.ItemIndicator>
                        </Combobox.Item>
                      )}
                    </Combobox.Collection>
                  </Combobox.Group>
                )}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
      {name &&
        selected.map(item => (
          <input
            key={encode(item)}
            type="hidden"
            name={name}
            value={String(item)}
            disabled={disabled}
          />
        ))}
    </div>
  )
}
