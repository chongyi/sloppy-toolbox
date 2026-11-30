import {
  defineTool, Link, NavLink, Outlet, useLocation, useNavigate, useParams, useSearchParams,
} from '@sloppy/tools-dev-sdk'

function Layout() {
  return <>
    <NavLink end to="/">Index</NavLink>
    <NavLink to="/projects">Projects</NavLink>
    <Outlet />
  </>
}

function Projects() {
  return <><h1>Projects layout</h1><Outlet /></>
}

function Index() {
  return <Link to="projects/a.b?view=list#row">Open project</Link>
}

function Project() {
  const { id } = useParams()
  const location = useLocation()
  const [search, setSearch] = useSearchParams()
  const navigate = useNavigate()
  return <>
    <h2>Project {id}</h2>
    <output>{location.pathname + location.search + location.hash}</output>
    <button onClick={() => setSearch({ view: 'grid' }, { replace: true })}>{search.get('view')}</button>
    <button onClick={() => navigate('/files/a/b?q=x#part', { state: { from: id } })}>Show file</button>
    <Link to="..">Parent route</Link>
    <Link to="../../../..">Tool index</Link>
  </>
}

function File() {
  const params = useParams()
  const { state } = useLocation()
  return <h2>File {params['*']} from {state?.from}</h2>
}

export default defineTool({ routes: [
  { Component: Layout, children: [
    { index: true, Component: Index },
    { path: 'projects', Component: Projects, children: [
      { index: true, Component: () => <h2>List</h2> },
      { path: ':id', Component: Project },
    ] },
    { path: 'files/*', Component: File },
  ] },
] })
