import { useEffect, useRef, useState, type MouseEvent } from 'react'
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  FolderOpen,
  Grid2X2,
  Layers3,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  X,
} from 'lucide-react'
import {
  defineTool,
  toolPath,
  useHost,
  type Catalog,
  type CatalogGroup,
  type HostAPI,
  type Locale,
  type ToolManifest,
  type ToolPageProps,
} from '@sloppy/tools-dev-sdk'
import { Button, InputGroup, InputGroupInput, Popover, Select, ToolIcon } from '@sloppy/ui-sdk'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@sloppy/ui-sdk/components/tabs'

import cover from './toolbox.webp'
import './home.css'

const copy = {
  'zh-CN': {
    title: '工具工作台',
    private: '浏览器本地运行',
    featured: '精选专题',
    browse: '浏览专题',
    prev: '上一个专题',
    next: '下一个专题',
    all: '全部工具',
    recent: '最近使用',
    favorites: '已标星',
    search: '搜索工具名称、功能或关键词',
    filters: '筛选',
    reset: '清除筛选',
    topic: '专题',
    star: '标星',
    unstar: '取消标星',
    open: '打开工具',
    none: '没有匹配的工具',
    noRecent: '还没有最近使用的工具',
    noFavorites: '还没有标星的工具',
    recentHelp: '打开一个工具后，可以在这里快速找到它。',
    starHelp: '点击工具卡片上的星标，即可将它收藏到这里。',
    searchHelp: '试试其他关键词，或清除当前筛选。',
    catalogError: '专题和筛选暂时无法加载。',
    retry: '重试',
    clearSearch: '清除搜索',
  },
  en: {
    title: 'Tool workspace',
    private: 'Runs in your browser',
    featured: 'Featured collection',
    browse: 'Explore collection',
    prev: 'Previous collection',
    next: 'Next collection',
    all: 'All tools',
    recent: 'Recent',
    favorites: 'Starred',
    search: 'Search tools by name or keyword',
    filters: 'Filter',
    reset: 'Clear filters',
    topic: 'Collection',
    star: 'Star',
    unstar: 'Unstar',
    open: 'Open tool',
    none: 'No matching tools',
    noRecent: 'No recently opened tools',
    noFavorites: 'No starred tools yet',
    recentHelp: 'Open a tool to find it here next time.',
    starHelp: 'Select the star on a tool to save it here.',
    searchHelp: 'Try another keyword or clear the filters.',
    catalogError: 'Collections and filters could not be loaded.',
    retry: 'Retry',
    clearSearch: 'Clear search',
  },
}

type View = 'all' | 'recent' | 'favorites'

const emptyCatalog: Catalog = { order: [], dimensions: [], topics: [] }

function ToolCard({
  tool,
  host,
  tags,
  locale,
  favorite,
}: {
  tool: ToolManifest
  host: HostAPI
  tags: string[]
  locale: Locale
  favorite: boolean
}) {
  const t = copy[locale]
  const url = toolPath(tool.id)

  function open(event: MouseEvent<HTMLAnchorElement>) {
    // 让浏览器处理带修饰键的点击，保留在新标签页打开工具的行为。
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.button !== 0) {
      return
    }

    event.preventDefault()
    host.navigate(url)
  }

  return (
    <article className="st-tool-card">
      <div className="st-card-top">
        <span className="st-card-icon" data-icon-name={tool.icon}>
          <ToolIcon name={tool.icon} size={24} />
        </span>
        <button
          className="st-star"
          aria-label={(favorite ? t.unstar : t.star) + ' · ' + tool.name[locale]}
          aria-pressed={favorite}
          onClick={() => host.toggleFavorite(tool.id)}
        >
          <Star size={17} fill={favorite ? 'currentColor' : 'none'} />
        </button>
      </div>
      <h2>
        <a href={url} onClick={open}>
          {tool.name[locale]}
        </a>
      </h2>
      <p>{tool.description[locale]}</p>
      <div className="st-card-bottom">
        <div className="st-tags">
          {tags.slice(0, 2).map(tag => (
            <span key={tag}>{tag}</span>
          ))}
        </div>
        <ArrowRight size={16} aria-hidden="true" />
      </div>
    </article>
  )
}

function CatalogFilter({
  locale,
  label,
  groups,
  value,
  onChange,
}: {
  locale: Locale
  label: string
  groups: CatalogGroup[]
  value: string
  onChange(value: string): void
}) {
  const options = [
    { value: '', label: copy[locale].all },
    ...groups.map(group => ({ value: group.id, label: group.name[locale] })),
  ]
  return (
    <label>
      <span>{label}</span>
      <Select
        aria-label={label}
        value={value}
        options={options}
        onChange={next => onChange(next ?? '')}
      />
    </label>
  )
}

function Home({ host }: ToolPageProps) {
  const { locale, tools, favorites, recent } = useHost(host)
  const t = copy[locale]

  const [catalog, setCatalog] = useState(emptyCatalog)
  const [catalogFailed, setCatalogFailed] = useState(false)
  const [refresh, setRefresh] = useState(0)

  const [view, setView] = useState<View>('all')
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<Record<string, string>>({})
  const [topicId, setTopicId] = useState('')
  const [slide, setSlide] = useState(0)
  const [filtersOpen, setFiltersOpen] = useState(false)

  const search = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLElement>(null)

  useEffect(() => {
    const request = new AbortController()
    setCatalogFailed(false)

    host
      .loadCatalog(request.signal)
      .then(data => {
        if (!request.signal.aborted) setCatalog(data)
      })
      .catch(() => {
        if (!request.signal.aborted) setCatalogFailed(true)
      })

    return () => request.abort()
  }, [host, refresh])

  useEffect(() => {
    function keyboard(e: KeyboardEvent) {
      const target = e.target as HTMLElement
      if (
        e.key === '/' &&
        !filtersOpen &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        !target.closest('input,textarea,select,[contenteditable="true"]')
      ) {
        e.preventDefault()
        search.current?.focus()
      }
    }

    window.addEventListener('keydown', keyboard)
    return () => window.removeEventListener('keydown', keyboard)
  }, [filtersOpen])

  const available = tools.filter(tool => tool.id !== 'home')
  const groups = catalog.dimensions.flatMap(dimension => dimension.options)
  const activeTopic = catalog.topics.find(topic => topic.id === topicId)
  const spotlight = catalog.topics[slide % Math.max(catalog.topics.length, 1)]
  const activeGroups = catalog.dimensions.flatMap(dimension =>
    dimension.options.filter(group => group.id === selected[dimension.id]),
  )
  const activeCount = activeGroups.length + Number(Boolean(activeTopic))

  // 各视图沿用自己的列表顺序。未列入目录排序的新工具放在已排序工具之后。
  const order = view === 'recent' ? recent : view === 'favorites' ? favorites : catalog.order
  const ranks = new Map(order.map((id, index) => [id, index]))
  const rank = (id: string) => ranks.get(id) ?? Number.MAX_SAFE_INTEGER

  const term = query.trim().toLowerCase()
  const matching = available
    .filter(tool => {
      if (view !== 'all' && !order.includes(tool.id)) return false
      if (activeTopic && !activeTopic.tools.includes(tool.id)) return false
      if (activeGroups.some(group => !group.tools.includes(tool.id))) return false

      // 搜索同时匹配中英文名称、描述和分类名，切换界面语言后仍可使用原关键词。
      const keywords = [
        tool.id,
        ...(tool.keywords ?? []),
        ...Object.values(tool.name),
        ...Object.values(tool.description),
        ...groups
          .filter(group => group.tools.includes(tool.id))
          .flatMap(group => Object.values(group.name)),
      ]
      return keywords.join(' ').toLowerCase().includes(term)
    })
    .sort((a, b) => rank(a.id) - rank(b.id))

  const actualCount = (ids: string[]) => available.filter(tool => ids.includes(tool.id)).length
  const counts = {
    all: available.length,
    recent: actualCount(recent),
    favorites: actualCount(favorites),
  }

  const tabs = [
    { id: 'all', Icon: Grid2X2 },
    { id: 'recent', Icon: Clock3 },
    { id: 'favorites', Icon: Star },
  ] as const

  function resetFilters() {
    setSelected({})
    setTopicId('')
  }

  function reset() {
    resetFilters()
    setQuery('')
  }

  function showTopic() {
    setTopicId(spotlight.id)
    setSelected({})
    setQuery('')
    setView('all')
    list.current?.scrollIntoView({ block: 'nearest' })
  }

  const empty = view !== 'all' && !counts[view] && !term && !activeCount ? view : 'all'

  return (
    <div className="st-home">
      <header className="st-home-title">
        <h1>{t.title}</h1>
        <span>
          <ShieldCheck size={15} />
          {t.private}
        </span>
      </header>

      {spotlight && (
        <section className="st-spotlight" aria-label={t.featured}>
          <img className="st-spotlight-art" src={cover} alt="" />
          <div className="st-spotlight-copy">
            <span className="st-kicker">
              <Layers3 size={14} />
              {t.featured}
            </span>
            <h2>{spotlight.name[locale]}</h2>
            <p>{spotlight.description[locale]}</p>
            <button className="st-explore" onClick={showTopic}>
              {t.browse}
              <ArrowRight size={15} />
            </button>
          </div>
          {catalog.topics.length > 1 && (
            <div className="st-slides">
              <button
                aria-label={t.prev}
                onClick={() =>
                  setSlide((slide + catalog.topics.length - 1) % catalog.topics.length)
                }
              >
                <ChevronLeft size={16} />
              </button>
              <span>
                {slide + 1} / {catalog.topics.length}
              </span>
              <button
                aria-label={t.next}
                onClick={() => setSlide((slide + 1) % catalog.topics.length)}
              >
                <ChevronRight size={16} />
              </button>
            </div>
          )}
        </section>
      )}

      {catalogFailed && (
        <p role="status">
          {t.catalogError}{' '}
          <button className="st-link" onClick={() => setRefresh(refresh + 1)}>
            {t.retry}
          </button>
        </p>
      )}

      <section ref={list} aria-label={t.all}>
        <Tabs
          value={view}
          onValueChange={value => {
            setView(value as View)
            reset()
            setFiltersOpen(false)
          }}
        >
          <TabsList className="st-tabs" aria-label={t.title}>
            {tabs.map(({ id, Icon }) => (
              <TabsTrigger key={id} value={id}>
                <Icon size={16} />
                {t[id]}
                <span>{counts[id]}</span>
              </TabsTrigger>
            ))}
          </TabsList>
          <TabsContent value={view}>
            <div className="st-toolbar">
              <InputGroup
                className="st-search"
                prefix={<Search size={17} aria-hidden="true" />}
                suffix={
                  query ? (
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={t.clearSearch}
                      onClick={() => {
                        setQuery('')
                        search.current?.focus()
                      }}
                    >
                      <X size={14} />
                    </Button>
                  ) : (
                    <kbd>/</kbd>
                  )
                }
              >
                <InputGroupInput
                  ref={search}
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  placeholder={t.search}
                  aria-label={t.search}
                />
              </InputGroup>
              <Popover
                aria-label={t.filters}
                open={filtersOpen}
                onOpenChange={setFiltersOpen}
                align="end"
                content={
                  <div className="st-filter-panel">
                    {catalog.dimensions.map(d => (
                      <CatalogFilter
                        key={d.id}
                        locale={locale}
                        label={d.name[locale]}
                        groups={d.options}
                        value={selected[d.id] ?? ''}
                        onChange={value => setSelected(current => ({ ...current, [d.id]: value }))}
                      />
                    ))}
                    <CatalogFilter
                      locale={locale}
                      label={t.topic}
                      groups={catalog.topics}
                      value={topicId}
                      onChange={setTopicId}
                    />
                    {activeCount > 0 && (
                      <Button variant="link" onClick={resetFilters}>
                        {t.reset}
                      </Button>
                    )}
                  </div>
                }
              >
                <Button variant="outline" className="st-filter">
                  <SlidersHorizontal size={15} />
                  {t.filters}
                  {activeCount > 0 && <b>{activeCount}</b>}
                  <ChevronDown size={14} />
                </Button>
              </Popover>
            </div>

            {activeCount > 0 && (
              <div className="st-active-filters">
                <Check size={14} />
                {[activeTopic, ...activeGroups]
                  .filter(Boolean)
                  .map(g => g!.name[locale])
                  .join(' · ')}
                <button aria-label={t.reset} onClick={resetFilters}>
                  <X size={14} />
                </button>
              </div>
            )}

            <div className="st-card-grid">
              {matching.map(tool => (
                <ToolCard
                  key={tool.id}
                  tool={tool}
                  host={host}
                  locale={locale}
                  favorite={favorites.includes(tool.id)}
                  tags={groups
                    .filter(group => group.tools.includes(tool.id))
                    .map(group => group.name[locale])}
                />
              ))}
            </div>

            {!matching.length && (
              <div className="st-empty">
                <FolderOpen size={24} />
                <h2>
                  {empty === 'recent' ? t.noRecent : empty === 'favorites' ? t.noFavorites : t.none}
                </h2>
                <p>
                  {empty === 'recent'
                    ? t.recentHelp
                    : empty === 'favorites'
                      ? t.starHelp
                      : t.searchHelp}
                </p>
                <button
                  className="st-link"
                  onClick={() => {
                    reset()
                    setView('all')
                  }}
                >
                  <BookOpen size={15} />
                  {t.all}
                </button>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </section>
    </div>
  )
}

export default defineTool({ pages: { '': Home } })
