import { useMemo } from 'react'
import { useToolLocale } from './context'

type Dictionary = Record<string, string>
type Value = string | number
type Placeholders<Text extends string> =
  Text extends `${string}{${infer Name}}${infer Rest}` ? Name | Placeholders<Rest> : never
type ValuesFor<Text extends string> =
  string extends Text ? [values?: Record<string, Value>]
    : [Placeholders<Text>] extends [never] ? []
      : [values: Record<Placeholders<Text>, Value>]
type KnownKeys<Resources, DefaultLocale extends keyof Resources> = {
  [L in keyof Resources]: Record<Exclude<keyof Resources[L], keyof Resources[DefaultLocale]>, never>
}

/**
 * 用默认语言的词典推导消息键和 {name} 参数。其他语言可以只提供部分翻译。
 * 放在独立 .ts 文件中的默认词典可使用 `as const` 保留占位符的字面量类型。
 */
export function createToolI18n<
  const Resources extends Record<string, Dictionary>,
  const DefaultLocale extends Extract<keyof Resources, string>,
>({
  defaultLocale, messages,
}: {
  defaultLocale: DefaultLocale
  messages: Resources & KnownKeys<Resources, DefaultLocale>
}) {
  type Base = Resources[DefaultLocale]
  type Key = Extract<keyof Base, string>
  const base = messages[defaultLocale]
  const dictionaries = new Map(
    Object.entries(messages).map(([tag, dictionary]) => [
      tag.toLowerCase(), dictionary,
    ]),
  )

  /** 在 React 以外也可按指定语言翻译。语言标签先精确匹配，再逐级尝试父语言。 */
  function forLocale<L extends string>(locale: L) {
    const chain: Dictionary[] = []
    const subtags = locale.toLowerCase().split('-')
    while (subtags.length) {
      const dictionary = dictionaries.get(subtags.join('-'))
      if (dictionary) chain.push(dictionary)
      subtags.pop()
    }
    // 自定义词典允许使用 Intl 无法识别的标签。此时格式化继续使用默认语言。
    const formatLocales = [locale, defaultLocale].flatMap(tag => {
      try {
        return Intl.getCanonicalLocales(tag)
      } catch (error) {
        if (error instanceof RangeError) return []
        throw error
      }
    })

    function t<K extends Key>(key: K, ...[values]: ValuesFor<Base[K]>) {
      const message = chain.find(dictionary => Object.hasOwn(dictionary, key))?.[key] ?? base[key]
      if (!values) return message
      const parameters: Record<string, Value> = values
      return message.replace(/\{([^{}]+)\}/g, (token, name: string) =>
        Object.hasOwn(parameters, name) ? String(parameters[name]) : token,
      )
    }

    return {
      locale,
      t,
      formatNumber(value: number | bigint, options?: Intl.NumberFormatOptions) {
        return new Intl.NumberFormat(formatLocales, options).format(value)
      },
      formatDate(value: Date | number, options?: Intl.DateTimeFormatOptions) {
        return new Intl.DateTimeFormat(formatLocales, options).format(value)
      },
    }
  }

  /** 在插件页面中自动订阅宿主语言，也可为一处特定视图指定语言。 */
  function useI18n<Override extends string = never>(override?: Override) {
    const hostLocale = useToolLocale()
    const locale = override ?? hostLocale
    return useMemo(() => forLocale(locale), [locale])
  }

  return { forLocale, useI18n }
}
