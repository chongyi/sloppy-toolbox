import { useCallback, useRef, useState } from 'react'
import { Check, ChevronDown, Folder, ListFilter, Search, Settings2, Star } from 'lucide-react'
import { useHostUI } from '@sloppy/tools-dev-sdk'
import { Button } from '@sloppy/ui-sdk'
import { Combobox } from '@sloppy/ui-sdk/components/combobox'
import { Popover, PopoverContent, PopoverTrigger } from '@sloppy/ui-sdk/components/popover'
import { managerTitle, useI18n } from './lang/zone-groups'
import { FAVORITES_GROUP_ID, useZoneGroups } from './zone-groups'
import { ZoneGroupManager } from './ZoneGroupManager'
import './zone-filters.css'

export function useManageZoneGroups() {
  const { dialog } = useHostUI()
  return useCallback(() => {
    void dialog.open({ title: managerTitle, render: ({ dialog }) => <ZoneGroupManager dialog={dialog} /> })
  }, [dialog])
}

type FilterSection = { value: string; items: string[] }

export function ZoneFilters({ selectedGroupIds, onSelectedGroupIdsChange, onManage }: {
  selectedGroupIds: readonly string[]
  onSelectedGroupIdsChange(ids: string[]): void
  onManage(): void
}) {
  const { t } = useI18n()
  const groups = useZoneGroups()
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const openingManager = useRef(false)
  const sections: FilterSection[] = [
    { value: 'following', items: [FAVORITES_GROUP_ID] },
    { value: 'groups', items: groups.filter(group => group.id !== FAVORITES_GROUP_ID).map(group => group.id) },
  ]
  const labels = new Map(groups.map(group => [group.id, group.id === FAVORITES_GROUP_ID ? t('following') : group.name]))
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button ref={trigger} variant="outline" aria-label={t('filters')} className="dt-filter-trigger">
          <ListFilter aria-hidden="true" />{t('filters')}
          {selectedGroupIds.length > 0 && <span className="dt-filter-count">{selectedGroupIds.length}</span>}
          <ChevronDown aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" collisionPadding={8} className="dt-filter-popover" aria-label={t('filters')}
        onCloseAutoFocus={event => {
          if (openingManager.current) event.preventDefault()
          openingManager.current = false
        }}>
        <Combobox.Root<string, true> inline multiple autoHighlight items={sections}
          value={[...selectedGroupIds]} onValueChange={onSelectedGroupIdsChange}
          itemToStringLabel={id => labels.get(id) ?? id}>
          <div className="dt-filter-search">
            <Search aria-hidden="true" />
            <Combobox.Input placeholder={t('search')} aria-label={t('search')} />
          </div>
          <Combobox.List className="dt-filter-list" aria-label={t('filters')}>
            {(section: FilterSection) => (
              <Combobox.Group key={section.value} items={section.items}>
                {section.value === 'groups' && <Combobox.GroupLabel className="stui-choice-label">{t('groups')}</Combobox.GroupLabel>}
                <Combobox.Collection>
                  {(id: string) => (
                    <Combobox.Item key={id} value={id} className="dt-filter-option">
                      {id === FAVORITES_GROUP_ID ? <Star aria-hidden="true" /> : <Folder aria-hidden="true" />}
                      <span>{labels.get(id)}</span>
                      <Combobox.ItemIndicator><Check aria-hidden="true" /></Combobox.ItemIndicator>
                    </Combobox.Item>
                  )}
                </Combobox.Collection>
              </Combobox.Group>
            )}
          </Combobox.List>
          <Combobox.Empty className="stui-choice-empty">{t('noMatches')}</Combobox.Empty>
        </Combobox.Root>
        <div className="dt-filter-footer">
          <Button variant="ghost" size="sm" onClick={() => {
            openingManager.current = true
            setOpen(false)
            trigger.current?.focus()
            onManage()
          }}><Settings2 aria-hidden="true" />{t('manage')}</Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
