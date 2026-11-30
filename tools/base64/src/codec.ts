export type Alphabet = 'standard' | 'url'

/** 将文本按 UTF-8 编码。标准 Base64 保留填充，Base64URL 省略末尾的等号。 */
export function encodeText(text: string, alphabet: Alphabet): string {
  const bytes = new TextEncoder().encode(text)
  const chunks: string[] = []

  // 分块展开字节，避免长文本超过 fromCharCode 的单次传参数量上限。
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    chunks.push(String.fromCharCode(...bytes.subarray(offset, offset + 8192)))
  }

  const encoded = btoa(chunks.join(''))
  if (alphabet === 'standard') return encoded

  return encoded.replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}

export type DecodeResult = { value: string } | { error: 'invalid-base64' | 'invalid-utf8' }

/** 忽略粘贴时带入的 ASCII 空白，分别报告 Base64 格式错误和 UTF-8 解码错误。 */
export function decodeText(encoded: string, alphabet: Alphabet): DecodeResult {
  const compact = encoded.replace(/[\t\n\f\r ]/g, '')
  const valid = alphabet === 'standard' ? /^[A-Za-z0-9+/]*={0,2}$/ : /^[A-Za-z0-9_-]*={0,2}$/
  if (!valid.test(compact)) return { error: 'invalid-base64' }

  let bytes: Uint8Array
  try {
    const binary = atob(compact.replaceAll('-', '+').replaceAll('_', '/'))
    bytes = Uint8Array.from(binary, char => char.charCodeAt(0))
  } catch {
    return { error: 'invalid-base64' }
  }

  try {
    // 保留开头的 U+FEFF，使带 BOM 的文本也能原样往返。
    return { value: new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes) }
  } catch {
    return { error: 'invalid-utf8' }
  }
}
