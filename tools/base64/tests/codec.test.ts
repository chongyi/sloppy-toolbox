import assert from 'node:assert/strict'
import test from 'node:test'

import { decodeText, encodeText } from '../src/codec'

test('UTF-8 text round-trips in both alphabets, including a BOM and multiple chunks', () => {
  for (const alphabet of ['standard', 'url'] as const) {
    for (const text of ['', '你好，世界', '👋🏽', '\ufeffstart', 'abc字'.repeat(4000)]) {
      assert.deepEqual(decodeText(encodeText(text, alphabet), alphabet), { value: text })
    }
  }

  assert.equal(encodeText('🙂', 'standard'), '8J+Zgg==')
  assert.equal(encodeText('🙂', 'url'), '8J-Zgg')
})

test('decoding accepts pasted whitespace and missing padding, and reports bad sources', () => {
  assert.deepEqual(decodeText(' YQ\n', 'standard'), { value: 'a' })

  for (const input of ['A', 'YQ=x', '==', 'AA===', '8J-Zgg==']) {
    assert.deepEqual(decodeText(input, 'standard'), { error: 'invalid-base64' })
  }

  assert.deepEqual(decodeText('8J+Zgg==', 'url'), { error: 'invalid-base64' })
  assert.deepEqual(decodeText('/w==', 'standard'), { error: 'invalid-utf8' })
})
