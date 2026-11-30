import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'

import { compute } from '../src/compute'
import { algorithms } from '../src/jobs'

test('all digest algorithms match reference outputs for empty, ASCII and UTF-8 input', async () => {
  for (const algorithm of algorithms) {
    for (const text of ['', 'abc', '中文 👩‍💻']) {
      const expected = createHash(algorithm.replace('-', '').toLowerCase())
        .update(text, 'utf8')
        .digest('hex')

      assert.deepEqual(await compute({ type: 'digest', algorithm, text }), {
        type: 'output',
        value: expected,
      })
    }
  }
})

for (const algorithm of ['Argon2id', 'bcrypt'] as const) {
  test(algorithm + ' creates random salted hashes and verifies encoded values', async () => {
    const input = { type: 'generate', algorithm, password: '白色 ☁' } as const
    const first = await compute(input)
    const second = await compute(input)

    assert(first.type === 'output' && second.type === 'output')
    assert.notEqual(first.value, second.value)

    assert.deepEqual(
      await compute({ type: 'verify', password: input.password, encoded: first.value }),
      { type: 'verified', matches: true },
    )
    assert.deepEqual(await compute({ type: 'verify', password: 'wrong', encoded: first.value }), {
      type: 'verified',
      matches: false,
    })
  })
}

test('verification distinguishes malformed hashes and excessive encoded work factors', async () => {
  const verify = (encoded: string) => compute({ type: 'verify', password: 'word', encoded })

  assert.deepEqual(await verify('bad'), { type: 'error', code: 'invalid' })

  const costly = '$argon2id$v=19$m=1048576,t=3,p=1$MTIzNDU2Nzg$MTIzNA'
  assert.deepEqual(await verify(costly), { type: 'error', code: 'cost' })

  assert.deepEqual(
    await compute({ type: 'generate', algorithm: 'bcrypt', password: '界'.repeat(25) }),
    { type: 'error', code: 'bcrypt-length' },
  )
})
