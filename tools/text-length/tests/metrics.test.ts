import assert from 'node:assert/strict'
import test from 'node:test'

import { measureText } from '../src/metrics'

test('empty text has zero metrics', () => {
  assert.deepEqual(measureText(''), {
    characters: 0,
    codePoints: 0,
    codeUnits: 0,
    bytes: 0,
    lines: 0,
  })
})

test('combining marks and emoji sequences remain individual user-visible characters', () => {
  assert.deepEqual(measureText('e\u0301'), {
    characters: 1,
    codePoints: 2,
    codeUnits: 2,
    bytes: 3,
    lines: 1,
  })

  assert.deepEqual(measureText('👩‍💻'), {
    characters: 1,
    codePoints: 3,
    codeUnits: 5,
    bytes: 11,
    lines: 1,
  })

  assert.equal(measureText('中文').bytes, 6)
})

test('CRLF counts as one line break and a trailing break starts a new line', () => {
  assert.equal(measureText('a\r\nb\rc\n').lines, 4)
  assert.equal(measureText('a\u2028b\u2029c').lines, 3)
})
