import { memo, useMemo, useState } from 'react'
import { Ellipsis, Star } from 'lucide-react'
import { Button, Select } from '@sloppy/ui-sdk'
import { useI18n } from './lang'
import { zoneCatalog, zoneTime } from './time'
import { FAVORITES_GROUP_ID, groupZoneIntersection, useZoneGroups, zoneGroups } from './zone-groups'
import type { OpenZoneMenu } from './ZoneActions'
import { ZoneFilters } from './ZoneFilters'

type TableFilter = { source: 'zones' | 'groups'; ids: string[] }

export const ZoneTable = memo(function ZoneTable({ ms, onZoneMenu, onManage }: {
  ms: number
  onZoneMenu: OpenZoneMenu
  onManage(): void
}) {
  const { t, locale } = useI18n()
  const groups = useZoneGroups()
  const [filter, setFilter] = useState<TableFilter>({ source: 'zones', ids: [] })
  const rows = useMemo(() => zoneCatalog(locale).map(region => ({
    ...region, ...zoneTime(ms, region.id),
  })), [locale, ms])
  const options = useMemo(() => rows.map(row => ({
    value: row.id,
    label: row.name === row.id ? `${row.id} (UTC${row.offset})` : `${row.name} · ${row.id} (UTC${row.offset})`,
    searchText: `${row.searchText} UTC${row.offset}`,
  })), [rows])

  const favorites = new Set(groups.find(group => group.id === FAVORITES_GROUP_ID)?.zoneIds)
  const groupIds = filter.source === 'groups' ? filter.ids.filter(id => groups.some(group => group.id === id)) : []
  const manual = filter.source === 'zones' && filter.ids.length > 0 ? new Set(filter.ids) : null
  // An active group intersection can be empty. Only null means show every zone.
  const matches = groupZoneIntersection(groups, groupIds) ?? manual
  const selected = matches ? [...matches] : []
  const visible = matches ? rows.filter(row => matches.has(row.id)) : rows

  return (
    <section className="dt-table-section" aria-labelledby="dt-table-title">
      <header className="dt-section-heading">
        <h2 id="dt-table-title">{t('allZones')}</h2>
        <span aria-live="polite">{t('count', { n: visible.length })}</span>
      </header>
      <div className="dt-table-filters">
        <Select multiple showSearch allowClear aria-label={t('filter')}
          placeholder={t('filterHint')} value={selected} options={options}
          onChange={ids => setFilter({ source: 'zones', ids })} />
        <ZoneFilters selectedGroupIds={groupIds} onManage={onManage}
          onSelectedGroupIdsChange={ids => setFilter({ source: 'groups', ids })} />
      </div>
      <div className="dt-table-scroll" role="region" aria-labelledby="dt-table-title" tabIndex={0}>
        <table aria-labelledby="dt-table-title">
          <thead><tr>
            <th scope="col">{t('zone')}</th><th scope="col">{t('time')}</th>
            <th scope="col">{t('date')}</th><th scope="col">{t('offset')}</th>
            <th scope="col" className="dt-actions-heading">{t('actions')}</th>
          </tr></thead>
          <tbody>{visible.map(row => {
            const followed = favorites.has(row.id)
            const actionLabel = t('zoneActions', { zone: row.id })
            const favoriteLabel = t('starZone', { zone: row.id })
            return (
              <tr key={row.id} data-zone={row.id}
                onContextMenu={event => {
                  event.preventDefault()
                  event.currentTarget.querySelector<HTMLButtonElement>('[aria-haspopup="menu"]')?.focus({ preventScroll: true })
                  void onZoneMenu(row.id, { x: event.clientX, y: event.clientY })
                }}
                onKeyDown={event => {
                  if (event.key === 'ContextMenu' || event.key === 'F10' && event.shiftKey) {
                    event.preventDefault()
                    void onZoneMenu(row.id, event.target as Element)
                  }
                }}>
                <th scope="row">{row.name}{row.name !== row.id && <small>{row.id}</small>}</th>
                <td>{row.time.slice(0, 5)}</td><td>{row.date}</td><td>UTC{row.offset}</td>
                <td className="dt-row-controls"><div>
                  <Button size="icon" variant="ghost" aria-label={favoriteLabel} aria-pressed={followed}
                    title={t(followed ? 'unfollowZone' : 'followZone')}
                    onClick={() => zoneGroups.setMember(FAVORITES_GROUP_ID, row.id, !followed)}>
                    <Star aria-hidden="true" fill={followed ? 'currentColor' : 'none'} />
                  </Button>
                  <Button size="icon" variant="ghost" aria-label={actionLabel} title={actionLabel} aria-haspopup="menu"
                    onClick={event => void onZoneMenu(row.id, event.currentTarget)}>
                    <Ellipsis aria-hidden="true" />
                  </Button>
                </div></td>
              </tr>
            )
          })}</tbody>
        </table>
        {!visible.length && <p className="dt-table-empty" role="status">{t('noMatchingZones')}</p>}
      </div>
    </section>
  )
})
