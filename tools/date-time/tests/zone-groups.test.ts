import assert from 'node:assert/strict'
import test from 'node:test'
import { createZoneGroupStore, FAVORITES_GROUP_ID, groupZoneIntersection } from '../src/zone-groups'

function memoryStorage(initial: string | null = null) {
  let raw = initial
  return {
    getItem() { return raw },
    setItem(_key: string, value: string) { raw = value },
    clear() { raw = null },
  }
}

test('groups and favorites retain independent memberships and intersect all selected groups', () => {
  const store = createZoneGroupStore()
  const east = store.addGroup(' East ')!
  const meetings = store.addGroup('Meetings')!
  const empty = store.addGroup('Empty')!
  for (const duplicate of ['  mEEtings  ', ' following ', '关注']) assert.equal(store.addGroup(duplicate), null)
  store.setMember(east, 'Asia/Shanghai', true)
  store.setMember(east, 'Asia/Tokyo', true)
  store.setMember(meetings, 'Japan', true)
  store.setMember(meetings, 'Etc/GMT+12', true)
  store.setMember(FAVORITES_GROUP_ID, 'Asia/Tokyo', true)
  store.setMember(FAVORITES_GROUP_ID, 'US/Eastern', true)
  store.setMember(east, 'Pacific/Unknown', true)
  let groups = store.getSnapshot()
  assert.equal(groups[1].name, 'East')
  assert.deepEqual(groups[1].zoneIds, ['Asia/Shanghai', 'Asia/Tokyo'])
  assert.deepEqual(groups[0].zoneIds, ['Asia/Tokyo', 'America/New_York'])
  assert.deepEqual(groupZoneIntersection(groups, []), null)
  assert.deepEqual(groupZoneIntersection(groups, [east, meetings, FAVORITES_GROUP_ID]), new Set(['Asia/Tokyo']))
  assert.deepEqual(groupZoneIntersection(groups, [east, empty]), new Set())
  assert.deepEqual(groupZoneIntersection(groups, ['deleted']), new Set())

  store.setMember(east, 'Japan', false)
  store.removeGroup(east)
  store.removeGroup(FAVORITES_GROUP_ID)
  assert.equal(store.addGroup('  '), null)
  groups = store.getSnapshot()
  assert.deepEqual(groups.map(group => group.name), ['', 'Meetings', 'Empty'])
  assert.deepEqual(groups[0].zoneIds, ['Asia/Tokyo', 'America/New_York'])
  assert.deepEqual(groups[1].zoneIds, ['Asia/Tokyo', 'Etc/GMT+12'])
})

test('subscriptions share a stable snapshot and a fresh store restores persisted edits', () => {
  const storage = memoryStorage()
  const store = createZoneGroupStore(storage)
  const observed: string[][] = []
  const unsubscribe = store.subscribe(() => observed.push([...store.getSnapshot()[0].zoneIds]))
  assert.strictEqual(store.getSnapshot(), store.getSnapshot())
  store.setMember(FAVORITES_GROUP_ID, 'Japan', true)
  const updated = store.getSnapshot()
  store.setMember(FAVORITES_GROUP_ID, 'Asia/Tokyo', true)
  assert.strictEqual(store.getSnapshot(), updated)
  assert.deepEqual(observed, [['Asia/Tokyo']])
  unsubscribe()
  store.setMember(store.addGroup('Europe')!, 'Europe/London', true)
  assert.deepEqual(observed, [['Asia/Tokyo']])
  assert.deepEqual(createZoneGroupStore(storage).getSnapshot(), store.getSnapshot())
})

test('malformed storage recovers valid groups, catalog members and the fixed favorites group', () => {
  const empty = [{ id: FAVORITES_GROUP_ID, name: '', zoneIds: [] }]
  for (const value of ['invalid JSON', '{}', 'null', '[]']) {
    assert.deepEqual(createZoneGroupStore(memoryStorage(value)).getSnapshot(), empty)
  }
  const storage = memoryStorage(JSON.stringify([
    null,
    { id: 'missing-name', name: ' ' },
    { id: 'travel', name: ' Trip ', zoneIds: ['Japan', 2, 'Asia/Tokyo', 'Typo/City'] },
    { id: 'travel', name: 'Duplicate' },
    { id: FAVORITES_GROUP_ID, name: 'Corrupt title', zoneIds: ['GMT'] },
  ]))
  assert.deepEqual(createZoneGroupStore(storage).getSnapshot(), [
    { id: FAVORITES_GROUP_ID, name: '', zoneIds: ['UTC'] },
    { id: 'travel', name: 'Trip', zoneIds: ['Asia/Tokyo'] },
  ])
})

test('pending storage events do not lose earlier edits from another tab and clears reach subscribers', () => {
  const storage = memoryStorage()
  const events = new EventTarget()
  const first = createZoneGroupStore(storage, events)
  const second = createZoneGroupStore(storage)
  let observed = first.getSnapshot()
  const unsubscribe = first.subscribe(() => { observed = first.getSnapshot() })
  second.addGroup('Europe')
  first.setMember(FAVORITES_GROUP_ID, 'UTC', true)
  assert.deepEqual(observed.map(group => group.name), ['', 'Europe'])
  assert.deepEqual(second.getSnapshot()[0].zoneIds, ['UTC'])
  storage.clear()
  events.dispatchEvent(Object.assign(new Event('storage'), { key: null }))
  assert.deepEqual(observed, [{ id: FAVORITES_GROUP_ID, name: '', zoneIds: [] }])
  unsubscribe()
})

test('storage errors keep current-page updates usable', () => {
  const storage = {
    getItem() { return null },
    setItem() { throw new Error('Storage quota exceeded') },
  }
  const store = createZoneGroupStore(storage)
  store.setMember(FAVORITES_GROUP_ID, 'UTC', true)
  assert.deepEqual(store.getSnapshot()[0].zoneIds, ['UTC'])
  const blocked = createZoneGroupStore({ ...storage, getItem() { throw new Error('Access denied') } })
  blocked.setMember(blocked.addGroup('Offline')!, 'Asia/Tokyo', true)
  assert.deepEqual(blocked.getSnapshot()[1].zoneIds, ['Asia/Tokyo'])
})
