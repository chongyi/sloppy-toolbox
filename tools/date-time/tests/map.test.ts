import assert from 'node:assert/strict'
import test from 'node:test'
import { cities, homeCamera, project, transformCamera, viewport, worldSize } from '../src/map/geometry'
import atlas from '../src/map/world.json'
import { canonicalZone, zoneTime } from '../src/time'

// Decode the atlas's relative SVG line segments and apply the same even-odd rule as the SVG.
function containsLocation(path: string, lon: number, lat: number) {
  const point = project(lon, lat)
  let inside = false
  for (const match of path.matchAll(/M(\d+),(\d+)l([^z]+)z/g)) {
    let x = Number(match[1])
    let y = Number(match[2])
    const start = [x, y]
    const edges = [...match[3].trim().matchAll(/(-?\d+),(-?\d+)/g)]
    for (let i = 0; i <= edges.length; i++) {
      const [nextX, nextY] = i === edges.length ? start : [x + Number(edges[i][1]), y + Number(edges[i][2])]
      if ((y > point.y) !== (nextY > point.y) && point.x < (nextX - x) * (point.y - y) / (nextY - y) + x) {
        inside = !inside
      }
      x = nextX
      y = nextY
    }
  }
  return inside
}

test('the offline atlas retains land, ocean and date-line timezone boundaries', () => {
  assert.equal(Object.keys(atlas.zones).length, 444)
  for (const { id, lon, lat } of cities) {
    assert.ok(containsLocation(atlas.zones[id], lon, lat), id)
  }
  const examples = [
    ['Asia/Kathmandu', 85.32, 27.72],
    ['America/St_Johns', -52.71, 47.56],
    ['Pacific/Apia', -171.77, -13.84],
    ['Pacific/Pago_Pago', -170.70, -14.28],
    ['Europe/Oslo', 18.96, 69.65],
    ['Antarctica/Rothera', -68.13, -67.57],
    ['Etc/GMT+5', -75, 32],
  ] as const
  for (const [id, lon, lat] of examples) {
    assert.ok(containsLocation(atlas.zones[id], lon, lat), id)
  }
})

test('pinching preserves the world point between moving fingers and respects the atlas zoom bounds', () => {
  const size = { width: 800, height: 400 }
  const from = { x: 220, y: 190 }
  const to = { x: 270, y: 205 }
  const start = { ...homeCamera, zoom: 2 }
  const before = viewport(start, 2)
  const next = transformCamera(start, size, { from, to, scale: 1.6 })
  const after = viewport(next, 2)
  assert.equal(next.zoom, 3.2)
  assert.equal(before.left + from.x / size.width * before.width, after.left + to.x / size.width * after.width)
  assert.equal(before.top + from.y / size.height * before.height, after.top + to.y / size.height * after.height)
  assert.equal(transformCamera(next, size, { from, to, scale: 1000 }).zoom, 16)
  assert.equal(transformCamera(next, size, { from, to, scale: 0.0001 }).zoom, 0.5)
})

test('all clickable map regions have clock rules in the shipped timezone database', () => {
  for (const id of Object.keys(atlas.zones)) {
    assert.match(zoneTime(Date.UTC(2026, 5, 1), canonicalZone(id)).time, /^\d\d:\d\d:\d\d$/, id)
  }
})

test('Mercator and camera cover the dateline, northern and southern projection limits', () => {
  assert.deepEqual(project(0, 0), { x: worldSize / 2, y: worldSize / 2 })
  assert.ok(Math.abs(project(0, 90).y) < 0.001)
  assert.ok(Math.abs(project(0, -90).y - worldSize) < 0.001)
  const northWest = viewport({ ...homeCamera, x: 0, y: 0, zoom: 4 }, 2)
  const southEast = viewport({ ...homeCamera, x: worldSize, y: worldSize, zoom: 4 }, 2)
  assert.equal(northWest.left, 0)
  assert.equal(northWest.top, 0)
  assert.equal(southEast.left + southEast.width, worldSize)
  assert.equal(southEast.top + southEast.height, worldSize)
  const fullWorld = viewport({ ...homeCamera, zoom: 0.5 }, 2)
  assert.equal(fullWorld.top, 0)
  assert.equal(fullWorld.height, worldSize)
  assert.equal(fullWorld.left + fullWorld.width / 2, worldSize / 2)
})
