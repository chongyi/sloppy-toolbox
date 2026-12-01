import { useId, useState, type FormEvent } from 'react'
import { Plus, Trash2, X } from 'lucide-react'
import type { DialogAPI } from '@sloppy/tools-dev-sdk'
import { Button, Input, Select } from '@sloppy/ui-sdk'
import { useI18n } from './lang/zone-groups'
import { zoneDisplayName } from './time'
import { FAVORITES_GROUP_ID, useZoneGroups, zoneGroups } from './zone-groups'

export function ZoneGroupManager({ dialog }: { dialog: DialogAPI }) {
  const { t, locale } = useI18n()
  const groups = useZoneGroups()
  const [view, setView] = useState<string>(FAVORITES_GROUP_ID)
  const [name, setName] = useState('')
  const [nameTaken, setNameTaken] = useState(false)
  const id = useId()
  const group = groups.find(item => item.id === view) ?? groups[0]
  const following = group.id === FAVORITES_GROUP_ID
  function create(event: FormEvent) {
    event.preventDefault()
    const created = zoneGroups.addGroup(name)
    if (created === null) {
      setNameTaken(true)
      return
    }
    setName('')
    setNameTaken(false)
    setView(created)
  }
  async function removeGroup() {
    if (await dialog.confirm({ title: t('confirmDelete', { name: group.name }), confirmLabel: t('delete'), destructive: true })) {
      zoneGroups.removeGroup(group.id)
      setView(FAVORITES_GROUP_ID)
    }
  }
  return (
    <div className="dt-group-manager">
      <div className="dt-group-field">
        <label htmlFor={id + '-view'}>{t('viewGroup')}</label>
        <div className="dt-group-controls">
          <Select id={id + '-view'} aria-label={t('viewGroup')} value={group.id}
            options={groups.map(item => ({ value: item.id, label: item.id === FAVORITES_GROUP_ID ? t('following') : item.name }))}
            onChange={next => { if (next) setView(next) }} />
          {!following && <Button variant="outline" size="icon" aria-label={t('delete')} title={t('delete')}
            onClick={() => void removeGroup()}><Trash2 aria-hidden="true" /></Button>}
        </div>
      </div>
      {group.zoneIds.length > 0 ? (
        <ul className="dt-group-members" aria-label={t('members')}>
          {group.zoneIds.map(zoneId => {
            const label = zoneDisplayName(zoneId, locale)
            const remove = t(following ? 'unfollow' : 'remove', { id: zoneId })
            return <li key={zoneId}>
              <span>{label}{label !== zoneId && <small>{zoneId}</small>}</span>
              <Button size="icon" variant="ghost" aria-label={remove} title={remove}
                onClick={() => zoneGroups.setMember(group.id, zoneId, false)}><X aria-hidden="true" /></Button>
            </li>
          })}
        </ul>
      ) : <p className="dt-group-empty">{t(following ? 'emptyFollowing' : 'emptyGroup')}</p>}
      <form className="dt-group-field dt-group-create" onSubmit={create}>
        <label htmlFor={id + '-name'}>{t('name')}</label>
        <div className="dt-group-controls">
          <Input id={id + '-name'} value={name} autoComplete="off" aria-invalid={nameTaken}
            aria-describedby={nameTaken ? id + '-error' : undefined}
            onChange={event => { setName(event.target.value); setNameTaken(false) }} />
          <Button type="submit" variant="outline" disabled={!name.trim()}><Plus aria-hidden="true" />{t('create')}</Button>
        </div>
        {nameTaken && <p role="alert" id={id + '-error'}>{t('nameTaken')}</p>}
      </form>
    </div>
  )
}
