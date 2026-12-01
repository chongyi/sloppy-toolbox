import { useCallback } from 'react'
import { Folder, Settings2, Star, StarOff } from 'lucide-react'
import { useHostUI, type ContextMenuAnchor, type ContextMenuItem } from '@sloppy/tools-dev-sdk'
import { useI18n } from './lang'
import { managerTitle } from './lang/zone-groups'
import { canonicalZone } from './time'
import { FAVORITES_GROUP_ID, zoneGroups } from './zone-groups'

export type OpenZoneMenu = (zoneId: string, anchor: ContextMenuAnchor) => Promise<void>

export function useZoneActions(onManage: () => void): OpenZoneMenu {
  const { contextMenu } = useHostUI()
  const { t } = useI18n()
  return useCallback(async (zoneId, anchor) => {
    const zone = canonicalZone(zoneId)
    const [favorites, ...custom] = zoneGroups.getSnapshot()
    const following = favorites.zoneIds.includes(zone)
    const groupActions: ContextMenuItem[] = custom.map(group => ({
      id: 'group:' + group.id,
      label: t(group.zoneIds.includes(zone) ? 'removeFromZoneGroup' : 'addToZoneGroup', { name: group.name }),
    }))
    if (groupActions.length) groupActions.push({ type: 'separator' })
    groupActions.push({ id: 'manage', label: managerTitle, icon: Settings2 })

    const action = await contextMenu.open({
      anchor,
      label: t('zoneActions', { zone }),
      items: [
        { id: 'follow', label: t(following ? 'unfollowZone' : 'followZone'), icon: following ? StarOff : Star },
        { type: 'submenu', label: t('zoneGroups'), icon: Folder, items: groupActions },
      ],
    })
    if (action === 'manage') onManage()
    else if (action === 'follow') zoneGroups.setMember(FAVORITES_GROUP_ID, zone, !following)
    else if (action) {
      const group = custom.find(item => action === 'group:' + item.id)
      if (group) zoneGroups.setMember(group.id, zone, !group.zoneIds.includes(zone))
    }
  }, [contextMenu, onManage, t])
}
