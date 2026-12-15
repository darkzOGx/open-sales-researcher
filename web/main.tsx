import '@fontsource-variable/inter/index.css'
import '@fontsource-variable/manrope/index.css'
import './style.css'
import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Activity,
  ArrowDownWideNarrow,
  ArrowRight,
  Bookmark,
  BriefcaseBusiness,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Download,
  Inbox,
  Layers3,
  ListFilter,
  LoaderCircle,
  PanelLeft,
  PenLine,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Upload,
  X,
} from 'lucide-react'
import type { Account, Workspace, Review } from '../src/core.js'
import { resultList, type Filter } from '../src/core.js'
import { Forms } from './forms.js'
import Brief from './brief.js'
import DemoActions, { type Stop } from './demo-actions.js'
import {
  hosted,
  Logo,
  request,
  message,
  Option,
  Popup,
  statuses,
  StatusPill,
  type Modal,
  type View,
} from './ui.js'

const nav = [
  ['accounts', 'Accounts', Layers3],
  ['shortlist', 'Shortlist', Bookmark],
  ['changes', 'Changes', Activity],
] as const
const titles = { accounts: 'Account review', shortlist: 'Shortlist', changes: 'What changed' }
const storage = hosted ? 'open-sales-researcher:demo:' : 'osr-v2'
const getPref = (name: string) => {
  try {
    return (hosted ? sessionStorage : localStorage).getItem(storage + name)
  } catch {
    return null
  }
}
const putPref = (name: string, value: string) => {
  try {
    const store = hosted ? sessionStorage : localStorage
    store.setItem(storage + name, value)
  } catch {
    /* session only */
  }
}
function App() {
  const [profile, setProfile] = useState(() => getPref('profile') || 'cloud')
  const [demo, setDemo] = useState(() => hosted || getPref('demo') !== '0')
  const [stop, setStop] = useState<Stop>()
  const [prior, setPrior] = useState(false)
  const [data, setData] = useState<Workspace>()
  const [version, reload] = useState(0)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [modal, open] = useState<Modal>(null)
  const [view, setView] = useState<View>('accounts')
  const [filter, setFilter] = useState<Filter>('All')
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState('')
  const [sort, setSort] = useState('Priority')
  const [mobileDetail, showDetail] = useState(false)
  const [toast, setToast] = useState('')
  const search = useRef<HTMLInputElement>(null)
  const params = new URLSearchParams({
    profile,
    demo: demo ? '1' : '0',
    prior: prior ? '1' : '0',
  }).toString()
  useEffect(() => {
    let active = true
    let timer: number | undefined
    function poll(count: number) {
      timer = window.setTimeout(async () => {
        try {
          const progress = await request<{ pending: number; paused: boolean }>('progress', params)
          if (!active) return
          if (progress.paused) {
            setToast('Research paused. Check local database access and restart the server.')
            return
          }
          if (progress.pending !== count) read()
          else poll(count)
        } catch (e) {
          if (active) setError(message(e))
        }
      }, 2000)
    }
    function read() {
      request<Workspace>('workspace', params)
        .then((result) => {
          if (!active) return
          setError('')
          setData(result)
          if (result.profile.id !== profile) setProfile(result.profile.id)
          if (result.pending) poll(result.pending)
          else if (result.nextRefresh && !demo)
            timer = window.setTimeout(read, Math.max(60000, result.nextRefresh - Date.now() + 61000))
        })
        .catch((e) => {
          if (active) setError(message(e))
        })
    }
    read()
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [params, version])
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(''), 3000)
    return () => clearTimeout(timer)
  }, [toast])
  useEffect(() => {
    const dismiss = (e: Event) => {
      for (const node of document.querySelectorAll<HTMLDetailsElement>('.popup[open]')) {
        if (!node.contains(e.target as Node)) node.open = false
      }
    }
    const keyboard = (e: KeyboardEvent) => {
      if (
        document.querySelector('dialog[open]') ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLInputElement
      )
        return
      if (e.key === '/') {
        e.preventDefault()
        search.current?.focus()
      }
      if (e.key === 'Escape' && !document.querySelector('.popup[open]')) showDetail(false)
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('focusin', dismiss)
    document.addEventListener('keydown', keyboard)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('focusin', dismiss)
      document.removeEventListener('keydown', keyboard)
    }
  }, [])
  if (!data || error)
    return (
      <div className="splash">
        <img src={import.meta.env.BASE_URL + 'mark.svg'} alt="" />
        <h2>Open Sales Researcher</h2>
        {error ? (
          <>
            <p role="alert">{error}</p>
            <button className="btn" onClick={() => reload((x) => x + 1)}>
              Retry connection
            </button>
          </>
        ) : (
          <LoaderCircle className="spin" />
        )}
      </div>
    )
  const { accounts } = data
  const list = accounts.filter(
    (a) => view === 'accounts' || (view === 'shortlist' ? a.review.saved : a.change),
  )
  const shown = resultList(list, filter, query, sort)
  const account = shown.find((a) => a.domain === selected) || shown[0]
  const exportQuery = new URLSearchParams({ scope: view, filter, sort, search: query })
  const changes = accounts.filter((a) => a.change).length,
    shortlist = accounts.filter((a) => a.review.saved).length
  const numbers = { accounts: accounts.length, changes, shortlist }
  const pursue = accounts.filter((a) => a.decision.status === 'Pursue').length
  const changeView = (value: View) => {
    setStop(undefined)
    setView(value)
    setFilter('All')
    setQuery('')
    setSelected('')
    showDetail(false)
  }
  const setSpace = (isDemo: boolean, earlier = false) => {
    setDemo(isDemo)
    setPrior(earlier)
    putPref('demo', isDemo ? '1' : '0')
    changeView('accounts')
  }
  const switchProfile = (id: string) => {
    setStop(undefined)
    setProfile(id)
    putPref('profile', id)
    setQuery('')
    setFilter('All')
  }
  const done = (text: string, opts?: { profile?: string; live?: boolean; domain?: string }) => {
    open(null)
    if (opts?.profile) switchProfile(opts.profile)
    if (opts?.live) setSpace(false)
    if (opts?.domain) setSelected(opts.domain)
    reload((x) => x + 1)
    setToast(text)
  }
  const action = async (path: string, body: unknown, text: string) => {
    if (busy) return false
    setBusy(true)
    try {
      await request(path, params, body)
      done(text)
      return true
    } catch (e) {
      setToast(message(e))
      return false
    } finally {
      setBusy(false)
    }
  }
  const save = (patch: Partial<Review>, text: string) => {
    setSelected(account.domain)
    return action('review', { domain: account.domain, patch }, text)
  }
  const pick = (row: Account) => {
    setStop(undefined)
    setSelected(row.domain)
    showDetail(true)
    if (window.matchMedia('(max-width:850px)').matches) window.scrollTo(0, 0)
  }
  const topDate = new Date(data.asOf).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: data.demo ? 'UTC' : undefined,
  })
  return (
    <>
      <header className="topbar">
        <div className="wrap top">
          <button className="brand" onClick={() => changeView('accounts')}>
            <img src={import.meta.env.BASE_URL + 'mark.svg'} alt="" />
            Open Sales <span>Researcher</span>
          </button>
          <nav>
            {nav.map(([id, name, Icon]) => (
              <button
                key={id}
                onClick={() => changeView(id)}
                aria-current={view === id ? 'page' : undefined}
              >
                <Icon />
                {name}
                {id !== 'accounts' && (
                  <span className={'count ' + (id === 'changes' && changes > 0 ? 'highlight' : '')}>
                    {numbers[id]}
                  </span>
                )}
              </button>
            ))}
          </nav>
          <div className="top-right">
            <Popup
              className="seller"
              label="Seller profile"
              button={
                <>
                  <BriefcaseBusiness />
                  <b>{data.profile.name}</b>
                  <ChevronDown />
                </>
              }
            >
              <span className="menu-heading">Seller profile</span>
              {data.profiles.map((p) => (
                <Option
                  key={p.id}
                  selected={p.id === data.profile.id}
                  onClick={() => switchProfile(p.id)}
                >
                  {p.name}
                </Option>
              ))}
              <hr />
              <button onClick={() => open('edit')}>
                <PenLine />
                Edit current profile
              </button>
              <button onClick={() => open('new')}>
                <Plus />
                New profile
              </button>
            </Popup>
            <button
              className="icon bare help-btn"
              title="How it works"
              aria-label="How it works"
              onClick={() => open('help')}
            >
              <CircleHelp />
            </button>
          </div>
        </div>
      </header>
      <main className={mobileDetail && account ? 'mobile-detail' : ''}>
        <div className="hero">
          <div className="wrap">
            <div className="hero-line">
              {hosted ? (
                <span className="demo-label">
                  <span className="space-dot" />
                  Live demo
                </span>
              ) : (
                <Popup
                  label="Switch workspace"
                  className="space-switch"
                  left
                  button={
                    <>
                      <span className="space-dot" />
                      {demo ? 'Demo data' : 'My accounts'}
                      <ChevronDown />
                    </>
                  }
                >
                  <span className="menu-heading">Workspace</span>
                  <Option selected={demo} onClick={() => setSpace(true)}>
                    Demo data
                  </Option>
                  <Option selected={!demo} onClick={() => setSpace(false)}>
                    My accounts · {data.total}
                  </Option>
                </Popup>
              )}
              {demo ? (
                <Popup
                  label="Review date"
                  className="date-picker"
                  left
                  button={
                    <>
                      <CalendarDays />
                      {topDate}
                      <ChevronDown />
                    </>
                  }
                >
                  <span className="menu-heading">Sample snapshots</span>
                  <Option selected={!prior} onClick={() => setSpace(true)}>
                    Dec 14, 2026
                  </Option>
                  <Option selected={prior} onClick={() => setSpace(true, true)}>
                    Dec 7, 2026
                  </Option>
                </Popup>
              ) : (
                <span className="today">
                  <CalendarDays />
                  {topDate}
                </span>
              )}
            </div>
            <h1>{titles[view]}</h1>
            {hosted ? (
              <div className="hero-actions demo-actions">
                <DemoActions
                  rows={shown}
                  prior={prior}
                  latest={() => setSpace(true)}
                  visit={(next) => {
                    changeView('accounts')
                    switchProfile(next.profile)
                    setSelected(next.domain)
                    setStop({ ...next })
                    showDetail(true)
                    window.scrollTo(0, 0)
                  }}
                  reset={async () => {
                    await request('reset', params)
                    setData(undefined)
                    switchProfile('cloud')
                    setSpace(true)
                    setSort('Priority')
                    reload((x) => x + 1)
                    setToast('Demo restored')
                  }}
                />
              </div>
            ) : (
              <div className="hero-actions">
                {prior ? (
                  <button className="btn primary" onClick={() => setSpace(true)}>
                    Return to latest <ArrowRight />
                  </button>
                ) : (
                  <button className="btn primary" onClick={() => open('import')}>
                    <Plus />
                    Import accounts
                  </button>
                )}
                {!demo && !!data.total && (
                  <button className="btn" onClick={() => open('refresh')}>
                    <RefreshCw className={data.pending ? 'spin' : ''} />
                    {data.pending
                      ? data.pending + ' pending'
                      : data.nextRefresh
                        ? 'Weekly refresh'
                        : 'Refresh'}
                  </button>
                )}
                {shown.length > 0 && (
                  <a
                    className="btn secondary"
                    href={'/api/export?' + params + '&' + exportQuery}
                    download
                  >
                    <Download />
                    Export CSV
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
        <div className="wrap body">
          {list.length ? (
            <div className="columns">
              <aside className="panel list">
                <div className="list-title">
                  <h2>
                    {view === 'accounts'
                      ? 'All accounts'
                      : view === 'shortlist'
                        ? 'Shortlisted'
                        : 'Updates'}{' '}
                    <span className="count">{list.length}</span>
                  </h2>
                  <Popup
                    label="Sort accounts"
                    className="sort"
                    button={
                      <>
                        <ArrowDownWideNarrow />
                        {sort}
                        <ChevronDown />
                      </>
                    }
                  >
                    <span className="menu-heading">Sort by</span>
                    {['Priority', 'Recent evidence', 'Name'].map((s) => (
                      <Option key={s} selected={s === sort} onClick={() => setSort(s)}>
                        {s}
                      </Option>
                    ))}
                  </Popup>
                </div>
                <div className="tools">
                  <label className="search">
                    <Search />
                    <input
                      ref={search}
                      type="search"
                      aria-label="Search accounts"
                      placeholder="Search accounts…"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                    {!query && <kbd>/</kbd>}
                  </label>
                  <Popup
                    className={'mini filter' + (filter === 'All' ? '' : ' filtered')}
                    label="Filter by priority"
                    button={<SlidersHorizontal />}
                  >
                    <span className="menu-heading">Filter by priority</span>
                    <Option selected={filter === 'All'} onClick={() => setFilter('All')}>
                      <ListFilter />
                      All · {list.length}
                    </Option>
                    {statuses.map((s) => (
                      <Option key={s} selected={filter === s} onClick={() => setFilter(s)}>
                        <StatusPill status={s} />
                        {list.filter((a) => a.decision.status === s).length}
                      </Option>
                    ))}
                  </Popup>
                </div>
                {filter !== 'All' && (
                  <button className="clear-filter" onClick={() => setFilter('All')}>
                    {filter} · {shown.length}
                    <X />
                  </button>
                )}
                <div className="accounts">
                  {!shown.length && (
                    <div className="zero">
                      <Search />
                      <h3>No accounts found</h3>
                      <button
                        className="text-btn"
                        onClick={() => {
                          setQuery('')
                          setFilter('All')
                        }}
                      >
                        Clear filters
                      </button>
                    </div>
                  )}
                  {shown.map((a) => (
                    <button
                      key={a.domain}
                      className="account"
                      aria-pressed={account?.domain === a.domain}
                      onClick={() => pick(a)}
                    >
                      <Logo account={a} small />
                      <span className="account-text grow">
                        <strong>
                          {a.name}
                          {a.review.saved && <Bookmark fill="currentColor" aria-label="Shortlisted" />}
                        </strong>
                        <span title={a.decision.headline}>
                          {a.pending
                            ? 'Checking website…'
                            : a.decision.status === 'Watch' &&
                                !a.review.override &&
                                a.evidence[0]?.passages[0]
                              ? a.evidence[0].passages[0]
                              : a.decision.headline}
                        </span>
                      </span>
                      {a.pending ? (
                        <LoaderCircle className="spin" />
                      ) : (
                        <StatusPill status={a.decision.status} />
                      )}
                      <ChevronRight className="row-arrow" />
                    </button>
                  ))}
                </div>
                <div className="list-foot">
                  {query || filter !== 'All'
                    ? shown.length + ' matches'
                    : view === 'accounts'
                      ? pursue + ' to pursue · ' + changes + ' ' + (changes === 1 ? 'change' : 'changes')
                      : list.length + ' accounts'}
                  {demo && <span>Fictional data</span>}
                </div>
              </aside>
              {account ? (
                <Brief
                  key={account.domain + data.profile.id + (data.demo ? data.asOf : '')}
                  data={data}
                  account={account}
                  stop={
                    stop?.profile === data.profile.id && stop?.domain === account.domain
                      ? stop
                      : undefined
                  }
                  prior={prior}
                  open={open}
                  back={() => showDetail(false)}
                  save={save}
                  busy={busy}
                  refresh={() => action('refresh', { domain: account.domain }, 'Research queued')}
                />
              ) : (
                <div className="panel empty">
                  <PanelLeft />
                  Select an account to see its research.
                </div>
              )}
            </div>
          ) : (
            <div className="panel empty large">
              {view === 'shortlist' ? <Bookmark /> : view === 'changes' ? <Activity /> : <Inbox />}
              <h2>
                {view === 'shortlist'
                  ? 'Your shortlist is empty'
                  : view === 'changes'
                    ? 'No new changes'
                    : 'Start with a target list'}
              </h2>
              <p>
                {view === 'shortlist'
                  ? 'Bookmark an account to save it for this seller profile.'
                  : view === 'changes'
                    ? 'New opportunities and priority changes will appear here.'
                    : 'Set your offer, then paste company domains or upload a CSV.'}
              </p>
              {view === 'accounts' ? (
                <div className="row">
                  <button className="btn" onClick={() => open('new')}>
                    <BriefcaseBusiness />
                    New profile
                  </button>
                  <button className="btn primary" onClick={() => open('import')}>
                    <Upload />
                    Import accounts
                  </button>
                </div>
              ) : (
                <button className="btn" onClick={() => changeView('accounts')}>
                  Browse accounts
                  <ArrowRight />
                </button>
              )}
            </div>
          )}
        </div>
      </main>
      {modal && (
        <Forms
          key={modal}
          modal={modal}
          data={data}
          params={params}
          account={account}
          close={() => open(null)}
          done={done}
        />
      )}
      {toast && (
        <div role="status" className="toast">
          {toast}
          <button aria-label="Dismiss notification" onClick={() => setToast('')}>
            <X />
          </button>
        </div>
      )}
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
