import { useEffect, useId, useMemo, useRef, useState, memo, type PointerEvent } from 'react'
import { Crosshair, Minus, Plus } from 'lucide-react'
import { canonicalZone, getSystemZone, zoneDisplayName, zoneTime } from './time'
import atlas from './map/world.json'
import { cities, homeCamera, project, viewport, worldSize, type Camera } from './map/geometry'
import en from './map/en'
import zhCN from './map/zh-cn'
import './map/world.css'

type Locale = 'zh-CN' | 'en'
const translations = { 'zh-CN': zhCN, en }
const regionPaths = Object.entries(atlas.zones)
const mappedZones = [...new Set(regionPaths.map(([id]) => canonicalZone(id)))].sort()
const swatches = ['#a8c9c1', '#d9cca9', '#c7d3b2', '#9abbb7', '#debd9d', '#c3c7a5', '#aec7c9', '#d3c4b1']

function downloadAtlas() {
  const url = URL.createObjectURL(new Blob([JSON.stringify(atlas)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'timezone-atlas-2026f.json'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function initialSelection() {
  const zone = canonicalZone(getSystemZone())
  return mappedZones.includes(zone) ? zone : 'UTC'
}

const MapRegions = memo(function MapRegions({ instant, selected }: { instant: number; selected: string }) {
  const regions = useMemo(() => regionPaths.map(([id, path]) => {
    const zone = canonicalZone(id)
    const local = zoneTime(instant, zone)
    const step = Math.round(local.offsetMinutes / 15)
    const index = ((Math.floor(step / 4) * 3 + step % 4) % swatches.length + swatches.length) % swatches.length
    return { id, path, zone, label: zone + ' · ' + local.date + ' ' + local.time.slice(0, 5), fill: swatches[index] }
  }), [instant])
  return (
    <g className="dt-atlas-regions" fillRule="evenodd">
      {regions.map(region => (
        <path key={region.id} data-zone={region.zone} d={region.path} fill={region.fill}
          className={region.zone === selected ? 'dt-atlas-active' : undefined}>
          <title>{region.label}</title>
        </path>
      ))}
    </g>
  )
})

export default function WorldMap({ epochMs, locale, live = false }: { epochMs: number; locale: Locale; live?: boolean }) {
  const words = translations[locale]
  const id = useId()
  const frame = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 820, height: 430 })
  const [camera, setCamera] = useState<Camera>(homeCamera)
  const [selected, setSelected] = useState(initialSelection)
  const [dragging, setDragging] = useState(false)
  const drag = useRef<{ x: number; y: number; camera: Camera; zone?: string; moved: boolean } | null>(null)
  const ratio = size.width / size.height
  const fullWorldZoom = Math.min(1, 1 / ratio)
  const view = viewport(camera, ratio)
  const local = zoneTime(epochMs, selected)

  useEffect(() => {
    const element = frame.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      if (width && height) setSize({ width, height })
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  function zoom(factor: number) {
    setCamera(previous => {
      const current = viewport(previous, ratio)
      return { x: current.left + current.width / 2, y: current.top + current.height / 2,
        zoom: Math.min(16, Math.max(fullWorldZoom, previous.zoom * factor)) }
    })
  }

  function pan(start: Camera, dx: number, dy: number) {
    const current = viewport(start, ratio)
    const next = viewport({
      x: current.left + current.width / 2 + dx * current.width / size.width,
      y: current.top + current.height / 2 + dy * current.height / size.height,
      zoom: start.zoom,
    }, ratio)
    setCamera({ x: next.left + next.width / 2, y: next.top + next.height / 2, zoom: start.zoom })
  }

  function pointerDown(event: PointerEvent<SVGSVGElement>) {
    if (!event.isPrimary || event.button !== 0) return
    const target = event.target as Element
    drag.current = { x: event.clientX, y: event.clientY, camera, moved: false,
      zone: target.closest('[data-zone]')?.getAttribute('data-zone') ?? undefined }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function pointerMove(event: PointerEvent<SVGSVGElement>) {
    const start = drag.current
    if (!start || !event.isPrimary) return
    const dx = start.x - event.clientX
    const dy = start.y - event.clientY
    if (Math.hypot(dx, dy) < 4 && !start.moved) return
    start.moved = true
    setDragging(true)
    pan(start.camera, dx, dy)
  }

  function pointerUp(event: PointerEvent<SVGSVGElement>) {
    if (!event.isPrimary) return
    const start = drag.current
    if (start?.zone && !start.moved) setSelected(start.zone)
    drag.current = null
    setDragging(false)
  }

  const labelCount = camera.zoom > 1 ? cities.length : size.width < 440 ? 4 : size.width < 680 ? 6 : 8
  const occupied: { x: number; y: number }[] = []
  const labels = cities.slice(0, labelCount).flatMap(city => {
    const p = project(city.lon, city.lat)
    const x = (p.x - view.left) / view.width * size.width
    const y = (p.y - view.top) / view.height * size.height
    if (x < 36 || x > size.width - 36 || y < 52 || y > size.height - 8) return []
    if (x > size.width - 125 && y < 86) return []
    if (occupied.some(other => Math.abs(other.x - x) < 82 && Math.abs(other.y - y) < 52)) return []
    occupied.push({ x, y })
    const clock = zoneTime(epochMs, city.id)
    return [{ city, x, y, clock }]
  })

  return (
    <div className="dt-atlas">
      <p className="dt-atlas-sr" id={id + '-help'}>{words.controls}</p>
      <div ref={frame} className="dt-atlas-frame" data-dragging={dragging}>
        <svg className="dt-atlas-svg" role="group" tabIndex={0} aria-label={words.world}
          aria-describedby={id + '-help'} viewBox={[view.left, view.top, view.width, view.height].join(' ')}
          onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp}
          onLostPointerCapture={() => { drag.current = null; setDragging(false) }}
          onKeyDown={event => {
            const directions: Record<string, [number, number]> = {
              ArrowUp: [0, -50], ArrowDown: [0, 50], ArrowLeft: [-50, 0], ArrowRight: [50, 0],
            }
            const delta = directions[event.key]
            if (delta) { event.preventDefault(); pan(camera, ...delta) }
          }}>
          <MapRegions instant={live ? Math.floor(epochMs / 60_000) * 60_000 : epochMs} selected={selected} />
          <g pointerEvents="none" aria-hidden="true">
            <path fillRule="evenodd" className="dt-atlas-water"
              d={'M0,0H' + worldSize + 'V' + worldSize + 'H0Z' + atlas.land} />
            <path d={atlas.land} fill="none" className="dt-atlas-coast" />
            <g className="dt-atlas-grid">
              {[-60, -30, 0, 30, 60].map(lat => {
                const { y } = project(0, lat)
                return <line key={lat} x1={0} x2={worldSize} y1={y} y2={y} />
              })}
              {[-150, -120, -90, -60, -30, 0, 30, 60, 90, 120, 150].map(lon => {
                const { x } = project(lon, 0)
                return <line key={lon} x1={x} x2={x} y1={0} y2={worldSize} />
              })}
            </g>
          </g>
        </svg>
        {labels.map(({ city, x, y, clock }) => (
          <button type="button" key={city.key} className="dt-atlas-label" style={{ left: x, top: y }}
            onClick={() => setSelected(canonicalZone(city.id))} aria-pressed={selected === canonicalZone(city.id)}
            aria-label={words.city[city.key] + ' · ' + clock.time + ' · ' + clock.date}>
            <span className="dt-atlas-city">{words.city[city.key]}</span>
            <strong>{clock.time.slice(0, 5)}</strong><small>{clock.date.slice(-5)}</small>
          </button>
        ))}
        <div className="dt-atlas-controls">
          <button type="button" title={words.more} aria-label={words.more} disabled={camera.zoom >= 16}
            onClick={() => zoom(2)}><Plus /></button>
          <button type="button" title={words.less} aria-label={words.less} disabled={camera.zoom <= fullWorldZoom}
            onClick={() => zoom(0.5)}><Minus /></button>
          <button type="button" title={words.reset} aria-label={words.reset}
            onClick={() => setCamera(homeCamera)}><Crosshair /></button>
        </div>
      </div>
      <div className="dt-atlas-details">
        <label>
          <span>{words.selected}</span>
          <select aria-label={words.selected} value={selected} onChange={event => setSelected(event.target.value)}>
            {mappedZones.map(zone => <option key={zone} value={zone}>{zone}</option>)}
          </select>
        </label>
        <div className="dt-atlas-time" title={zoneDisplayName(selected, locale)}>
          <strong>{local.time}</strong><small>{local.date} · UTC{local.offset}</small>
        </div>
      </div>
      <div className="dt-atlas-credits">
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a>
        <span>·</span><a href="https://github.com/evansiroky/timezone-boundary-builder/releases/tag/2026f" target="_blank" rel="noreferrer">Timezone Boundary Builder 2026f</a>
        <span>·</span><a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noreferrer">ODbL</a>
        <span>·</span><button type="button" onClick={downloadAtlas}>{words.data}</button>
      </div>
    </div>
  )
}
