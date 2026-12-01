import assert from 'node:assert/strict'
import test from 'node:test'
import { WindowHeaders } from '../src/WindowHeaders'

test('registering the same header again preserves the snapshot and only the newest release clears it', () => {
  const headers = new WindowHeaders()
  const page = headers.createScope()
  const options = { title: 'Atlas', actions: [{ id: 'reset', label: 'Reset', onSelect() {} }] }
  let updates = 0
  headers.subscribe(() => { updates++ })
  const first = page.api.set(options)
  const second = page.api.set({ ...options, actions: options.actions.map(action => ({ ...action })) })
  assert.equal(headers.getSnapshot(), options)
  assert.equal(updates, 1)
  first()
  assert.equal(headers.getSnapshot(), options)
  second()
  assert.equal(headers.getSnapshot(), undefined)
  assert.equal(updates, 2)
})

test('unmounting a page blocks late header writes and preserves a newer page registration', () => {
  const headers = new WindowHeaders()
  const first = headers.createScope()
  const second = headers.createScope()
  const release = first.api.set({ title: 'First' })
  second.api.set({ title: 'Second' })
  first.dispose()
  release()
  first.api.set({ title: 'Late result' })
  assert.equal(headers.getSnapshot()?.title, 'Second')
  second.dispose()
  assert.equal(headers.getSnapshot(), undefined)
})
