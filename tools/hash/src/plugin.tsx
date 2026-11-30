import { defineTool, NavLink, Outlet, useToolHost } from '@sloppy/tools-dev-sdk'
import { ToolHeader } from '@sloppy/ui-sdk'
import { useI18n } from './lang'
import { DigestPage } from './routes/Digest'
import { PasswordPage } from './routes/Password'
import './tool.css'

function HashLayout() {
  const { tool } = useToolHost()
  const { t, locale } = useI18n()
  return (
    <div className="tool-page hash-tool">
      <ToolHeader icon={tool.icon} title={tool.name[locale]} description={tool.description[locale]} />
      <nav className="hash-pages" aria-label={tool.name[locale]}>
        <NavLink to="/" end>{t('digest')}</NavLink>
        <NavLink to="/password">{t('passwordHash')}</NavLink>
      </nav>
      <Outlet />
    </div>
  )
}

export default defineTool({
  routes: [{
    Component: HashLayout,
    children: [
      { index: true, Component: DigestPage },
      { path: 'password', Component: PasswordPage },
    ],
  }],
})
