import { useState } from 'react'
import { defineTool, Link, Outlet, useParams, useToolHost, useToolState } from '@sloppy/tools-dev-sdk'
import { Button, ToolHeader } from '@sloppy/ui-sdk'
import { ControlsPage } from './controls'
import { useI18n } from './i18n'
import './tool.css'

function ExampleLayout() {
  const { t } = useI18n()
  return (
    <section className="tool-page grid gap-5 text-foreground">
      <ToolHeader icon="example" title={t('title')} />
      <Outlet />
    </section>
  )
}

// 只有此命名切片交给宿主保存。两个页面共用它，离开工具再返回时仍能恢复。
function SessionCounter() {
  const host = useToolHost()
  const { t } = useI18n()
  const [count, setCount] = useToolState('count', 0)
  return (
    <div className="tool-panel grid justify-items-start gap-3">
      <p>{t('sessionCount', { count })}</p>
      <div className="tool-actions">
        <Button onClick={() => setCount(value => value + 1)}>
          {t('addToSession')}
        </Button>
        <Button variant="outline" onClick={() => host.state.clear('count')}>
          {t('resetSession')}
        </Button>
      </div>
    </div>
  )
}

function Overview() {
  const { t } = useI18n()
  const [count, setCount] = useState(0)
  return (
    <>
      <div className="tool-panel grid justify-items-start gap-3">
        <p>{t('localCount', { count })}</p>
        <Button onClick={() => setCount(value => value + 1)}>
          {t('addOne')}
        </Button>
      </div>
      <SessionCounter />
      <Link className="w-fit text-primary underline" to="ui/default">{t('controls')}</Link>
      <Link className="w-fit text-primary underline" to="items/first">
        {t('details')}
      </Link>
    </>
  )
}

function ItemDetails() {
  const { t } = useI18n()
  const { id } = useParams()
  return (
    <>
      <p>{t('item', { id: id ?? '' })}</p>
      <SessionCounter />
      <Link className="w-fit text-primary underline" to="..">
        {t('back')}
      </Link>
    </>
  )
}

export default defineTool({
  routes: [
    {
      Component: ExampleLayout,
      children: [
        { index: true, Component: Overview },
        { path: 'items/:id', Component: ItemDetails },
        { path: 'ui/:presetId?', Component: ControlsPage },
      ],
    },
  ],
})
