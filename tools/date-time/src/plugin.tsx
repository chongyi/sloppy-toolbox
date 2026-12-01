import { lazy, Suspense } from 'react'
import { CalendarDays, Clock3, Globe2 } from 'lucide-react'
import { defineTool, NavLink, Outlet, useToolHost } from '@sloppy/tools-dev-sdk'
import { ToolHeader, ToolPage } from '@sloppy/ui-sdk'
import { useI18n } from './lang'
import { TimeZonePage } from './TimeZonePage'
import { TimestampPage } from './TimestampPage'
import './tool.css'

const CalendarPage = lazy(() => import('./calendar/CalendarPage'))

function CalendarRoute() {
  const { t } = useI18n()
  return <Suspense fallback={<p role="status">{t('calendarLoading')}</p>}><CalendarPage /></Suspense>
}

function DateTimeLayout() {
  const { tool } = useToolHost()
  const { locale, t } = useI18n()
  return (
    <ToolPage className="dt-tool">
      <ToolHeader icon={tool.icon} title={tool.name[locale]} description={tool.description[locale]} />
      <nav className="dt-nav" aria-label={tool.name[locale]}>
        <NavLink to="/" end><Globe2 aria-hidden="true" />{t('zones')}</NavLink>
        <NavLink to="/timestamp"><Clock3 aria-hidden="true" />{t('timestamps')}</NavLink>
        <NavLink to="/calendar"><CalendarDays aria-hidden="true" />{t('calendar')}</NavLink>
      </nav>
      <Outlet />
    </ToolPage>
  )
}

export default defineTool({
  routes: [{
    Component: DateTimeLayout,
    children: [
      { index: true, Component: TimeZonePage },
      { path: 'timestamp', Component: TimestampPage },
      { path: 'calendar', Component: CalendarRoute },
    ],
  }],
})
