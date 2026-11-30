import assert from 'node:assert/strict'
import test from 'node:test'
import { createToolStateRegistry } from '../src/state'

test('a slice restores its last value when a tool is reopened; new host sessions start fresh', () => {
  const session = createToolStateRegistry()
  const scope = session.forTool('example-tool')
  let initializations = 0
  const initial = () => {
    initializations++
    return { count: 0 }
  }
  const first = scope.slice('model', initial)
  assert.equal(initializations, 0)
  assert.equal(first.getSnapshot(), first.getSnapshot())
  first.set(current => ({ count: current.count + 1 }))
  first.set(current => ({ count: current.count + 1 }))

  const other = session.forTool('other-tool').slice('model', () => ({ count: 10 }))
  assert.deepEqual(other.getSnapshot(), { count: 10 })
  other.set({ count: 20 })

  const reopened = session.forTool('example-tool').slice('model', initial)
  assert.deepEqual(reopened.getSnapshot(), { count: 2 })
  assert.equal(reopened.getSnapshot(), first.getSnapshot())
  assert.equal(scope, session.forTool('example-tool'))
  assert.equal(initializations, 1)

  const newSession = createToolStateRegistry()
  const newModel = newSession.forTool('example-tool').slice('model', initial)
  assert.deepEqual(newModel.getSnapshot(), { count: 0 })
})

test('multiple subscribers see the newest snapshot, can unsubscribe, and ignore unrelated updates', () => {
  const scope = createToolStateRegistry().forTool('example-tool')
  const first = scope.slice('counter', 0)
  const second = scope.slice('counter', 0)
  const seenA: number[] = []
  const seenB: number[] = []
  const stopA = first.subscribe(() => seenA.push(first.getSnapshot()))
  const stopB = second.subscribe(() => seenB.push(second.getSnapshot()))

  first.set(3)
  second.set(current => current * 2)
  first.set(6)
  scope.slice('other', 0).set(10)
  stopA()
  first.set(current => current + 1)
  stopB()
  second.set(8)

  assert.deepEqual(seenA, [3, 6])
  assert.deepEqual(seenB, [3, 6, 7])
  assert.equal(first.getSnapshot(), 8)
})

test('targeted and full clear reinitialize mounted slices and isolate other tool IDs', () => {
  const session = createToolStateRegistry()
  const scope = session.forTool('one')
  const counter = scope.slice('counter', () => 2)
  const title = scope.slice('title', 'Untitled')
  const other = session.forTool('two').slice('counter', 0)
  counter.set(9)
  title.set('Memo')
  other.set(5)
  const seen: number[] = []
  const stop = counter.subscribe(() => seen.push(counter.getSnapshot()))

  scope.clear('counter')
  assert.deepEqual(seen, [2])
  assert.equal(title.getSnapshot(), 'Memo')
  counter.set(3)
  scope.clear()
  assert.deepEqual(seen, [2, 3, 2])
  assert.equal(title.getSnapshot(), 'Untitled')
  assert.equal(other.getSnapshot(), 5)
  stop()
  scope.clear('counter')
  assert.equal(scope.slice('counter', 4).getSnapshot(), 4)
})

test('undefined and function-valued state follow lazy initialization and updater semantics', () => {
  const scope = createToolStateRegistry().forTool('one')
  let calls = 0
  const optional = scope.slice<number | undefined>('optional', () => {
    calls++
    return undefined
  })
  assert.equal(optional.getSnapshot(), undefined)
  assert.equal(optional.getSnapshot(), undefined)
  assert.equal(calls, 1)

  const callback = scope.slice('callback', () => () => 1)
  assert.equal(callback.getSnapshot()(), 1)
  callback.set(() => () => 2)
  assert.equal(callback.getSnapshot()(), 2)
})
