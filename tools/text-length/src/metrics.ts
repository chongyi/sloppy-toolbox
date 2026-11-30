const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
const encoder = new TextEncoder()

function count(items: Iterable<unknown>): number {
  let length = 0
  for (const _ of items) length++
  return length
}

/**
 * 分别按字素簇、Unicode 码点、UTF-16 码元及 UTF-8 字节统计长度。
 * 空文本为零行，CRLF 视作一次换行，末尾换行会产生一个空行。
 */
export function measureText(text: string) {
  return {
    characters: count(graphemes.segment(text)),
    codePoints: count(text),
    codeUnits: text.length,
    bytes: encoder.encode(text).length,
    lines: text === '' ? 0 : 1 + count(text.matchAll(/\r\n|[\r\n\u2028\u2029]/g)),
  }
}
