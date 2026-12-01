import { getSystemZone, zoneCatalog } from './time'

export function zoneOptions(locale: string) {
  const options = zoneCatalog(locale).map(({ id, name }) => ({
    value: id, label: name === id ? id : `${name} · ${id}`,
  }))
  const system = getSystemZone()
  if (!options.some(option => option.value === system)) {
    options.unshift({ value: system, label: system })
  }
  return options
}
