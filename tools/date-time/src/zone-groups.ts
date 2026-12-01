import { useSyncExternalStore } from 'react'
import en from './lang/zone-groups/en'
import zhCN from './lang/zone-groups/zh-cn'
import { canonicalZone, zoneCatalog } from './time'

export interface ZoneGroup {
  readonly id: string
  readonly name: string
  readonly zoneIds: readonly string[]
}

export const FAVORITES_GROUP_ID = 'favorites'
const storageKey = 'sloppy-toolbox.date-time.zone-groups.v1'
const favorites: ZoneGroup = { id: FAVORITES_GROUP_ID, name: '', zoneIds: [] }
const initialGroups: readonly ZoneGroup[] = [favorites]
const reservedNames = new Set([en.following.toLowerCase(), zhCN.following.toLowerCase()])

let catalogIds: ReadonlySet<string> | undefined
function knownZone(value: unknown) {
  if (typeof value !== 'string') return null
  catalogIds ??= new Set(zoneCatalog('en').map(zone => zone.id))
  const id = canonicalZone(value)
  return catalogIds.has(id) ? id : null
}

function uniqueZones(values: unknown): string[] {
  const ids = new Set<string>()
  if (Array.isArray(values)) {
    for (const value of values) {
      const id = knownZone(value)
      if (id) ids.add(id)
    }
  }
  return [...ids]
}

function readGroups(raw: string | null): readonly ZoneGroup[] {
  if (!raw) return initialGroups
  let rows: unknown
  try { rows = JSON.parse(raw) } catch { return initialGroups }
  if (!Array.isArray(rows)) return initialGroups
  const groups = new Map<string, ZoneGroup>()
  for (const row of rows) {
    if (!row || typeof row.id !== 'string' || !row.id.trim() || groups.has(row.id)) continue
    const name = typeof row.name === 'string' ? row.name.trim() : ''
    if (!name && row.id !== FAVORITES_GROUP_ID) continue
    groups.set(row.id, {
      id: row.id, name: row.id === FAVORITES_GROUP_ID ? '' : name, zoneIds: uniqueZones(row.zoneIds),
    })
  }
  const first = groups.get(FAVORITES_GROUP_ID) ?? favorites
  groups.delete(FAVORITES_GROUP_ID)
  return [first, ...groups.values()]
}

/** No selection leaves the caller's catalog unrestricted. A selected empty group matches no zones. */
export function groupZoneIntersection(groups: readonly ZoneGroup[], selectedGroupIds: readonly string[]): Set<string> | null {
  let intersection: Set<string> | null = null
  for (const id of selectedGroupIds) {
    const group = groups.find(group => group.id === id)
    if (!group) return new Set()
    const members = new Set(group.zoneIds)
    if (intersection === null) {
      intersection = members
    } else {
      for (const zone of intersection) {
        if (!members.has(zone)) intersection.delete(zone)
      }
    }
    if (intersection.size === 0) break
  }
  return intersection
}

type GroupStorage = Pick<Storage, 'getItem' | 'setItem'>

export function createZoneGroupStore(storage?: GroupStorage, events?: EventTarget) {
  let groups = initialGroups
  let lastRead: string | null = null
  const listeners = new Set<() => void>()

  function getSnapshot() {
    try {
      const raw = storage?.getItem(storageKey) ?? null
      if (raw !== lastRead) {
        groups = readGroups(raw)
        lastRead = raw
      }
    } catch { /* Keep the in-memory state when browser storage is unavailable. */ }
    return groups
  }

  function notify() {
    for (const listener of listeners) listener()
  }

  function onStorage(event: Event) {
    const { key, storageArea } = event as StorageEvent
    if ((!storageArea || storageArea === storage) && (key === storageKey || key === null)) notify()
  }

  function save(next: readonly ZoneGroup[]) {
    groups = next
    if (storage) {
      const raw = JSON.stringify(next)
      try {
        storage.setItem(storageKey, raw)
        lastRead = raw
      } catch { /* Keep notifying this page even if persistence is blocked. */ }
    }
    notify()
  }

  return {
    getSnapshot,
    subscribe(listener: () => void) {
      if (!listeners.size) events?.addEventListener('storage', onStorage)
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
        if (!listeners.size) events?.removeEventListener('storage', onStorage)
      }
    },
    addGroup(name: string): string | null {
      const trimmed = name.trim()
      const key = trimmed.toLowerCase()
      const current = getSnapshot()
      if (!key || reservedNames.has(key) || current.some(group => group.name.toLowerCase() === key)) return null
      const id = 'group-' + crypto.getRandomValues(new Uint32Array(4)).join('-')
      save([...current, { id, name: trimmed, zoneIds: [] }])
      return id
    },
    removeGroup(id: string) {
      if (id === FAVORITES_GROUP_ID) return
      const current = getSnapshot()
      const next = current.filter(group => group.id !== id)
      if (next.length !== current.length) save(next)
    },
    setMember(id: string, zoneId: string, included: boolean) {
      const zone = knownZone(zoneId)
      if (!zone) return
      const current = getSnapshot()
      const group = current.find(item => item.id === id)
      if (!group || group.zoneIds.includes(zone) === included) return
      const zoneIds = included ? [...group.zoneIds, zone] : group.zoneIds.filter(item => item !== zone)
      save(current.map(item => item === group ? { ...group, zoneIds } : item))
    },
  }
}

function browserStore() {
  if (typeof window === 'undefined') return createZoneGroupStore()
  try { return createZoneGroupStore(window.localStorage, window) } catch { return createZoneGroupStore() }
}

export const zoneGroups = browserStore()

export function useZoneGroups() {
  return useSyncExternalStore(zoneGroups.subscribe, zoneGroups.getSnapshot, () => initialGroups)
}
