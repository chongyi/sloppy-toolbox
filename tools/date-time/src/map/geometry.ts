import type { PanZoomChange } from '@sloppy/tools-dev-sdk'

export const worldSize = 36_000
const polarLimit = 85.05112878
export const homeCamera = { x: worldSize / 2, y: worldSize * 0.443, zoom: 1 }
export type Camera = typeof homeCamera

export function project(longitude: number, latitude: number) {
  const radians = Math.max(-polarLimit, Math.min(polarLimit, latitude)) * Math.PI / 180
  return {
    x: (longitude + 180) / 360 * worldSize,
    y: (1 - Math.asinh(Math.tan(radians)) / Math.PI) * worldSize / 2,
  }
}

export function viewport(camera: Camera, ratio: number) {
  const width = worldSize / camera.zoom
  const height = width / ratio
  const left = width >= worldSize ? (worldSize - width) / 2 : Math.max(0, Math.min(worldSize - width, camera.x - width / 2))
  const top = height >= worldSize ? (worldSize - height) / 2 : Math.max(0, Math.min(worldSize - height, camera.y - height / 2))
  return { left, top, width, height }
}

export function minimumZoom(ratio: number) {
  return Math.min(1, 1 / ratio)
}

/** Keep the world point under the old anchor beneath the new anchor, up to the atlas edges. */
export function transformCamera(camera: Camera, size: { width: number; height: number }, { from, to, scale }: PanZoomChange): Camera {
  const ratio = size.width / size.height
  const before = viewport(camera, ratio)
  const zoom = Math.max(minimumZoom(ratio), Math.min(16, camera.zoom * scale))
  const width = worldSize / zoom
  const height = width / ratio
  const next = viewport({
    x: before.left + from.x / size.width * before.width + (0.5 - to.x / size.width) * width,
    y: before.top + from.y / size.height * before.height + (0.5 - to.y / size.height) * height,
    zoom,
  }, ratio)
  return { x: next.left + width / 2, y: next.top + height / 2, zoom }
}

// The first three points also serve as the compact layout's overview labels.
export const cities = [
  { key: 'newYork', id: 'America/New_York', lon: -74.01, lat: 40.71 },
  { key: 'london', id: 'Europe/London', lon: -0.13, lat: 51.51 },
  { key: 'shanghai', id: 'Asia/Shanghai', lon: 121.47, lat: 31.23 },
  { key: 'saoPaulo', id: 'America/Sao_Paulo', lon: -46.63, lat: -23.55 },
  { key: 'sydney', id: 'Australia/Sydney', lon: 151.21, lat: -33.87 },
  { key: 'nairobi', id: 'Africa/Nairobi', lon: 36.82, lat: -1.29 },
  { key: 'losAngeles', id: 'America/Los_Angeles', lon: -118.24, lat: 34.05 },
  { key: 'kolkata', id: 'Asia/Kolkata', lon: 88.36, lat: 22.57 },
  { key: 'tokyo', id: 'Asia/Tokyo', lon: 139.69, lat: 35.68 },
] as const
