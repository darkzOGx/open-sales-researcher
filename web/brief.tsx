import { useState, useEffect } from 'react'
import {
  ArrowLeft,
  ArrowUpRight,
  BellPlus,
  Bookmark,
  Building2,
  Check,
  ChevronRight,
  CircleAlert,
  Clock3,
  Ellipsis,
  ExternalLink,
  FileText,
  History,
  Lightbulb,
  MessageSquareText,
  PenLine,
  RefreshCw,
  StickyNote,
  Trash2,
  X,
  Zap,
} from 'lucide-react'
import type { Account, Page, Review, Workspace } from '../src/core.js'
import type { Stop } from './demo-actions.js'
import { date, Logo, Option, Popup, StatusPill, statuses, type Modal } from './ui.js'

type Props = {
  account: Account
  stop?: Stop
  data: Workspace
  prior: boolean
  open: (m: Modal) => void
  back: () => void
  refresh: () => void
  save: (patch: Partial<Review>, text: string) => Promise<boolean>
  busy: boolean
}
function Source({ page, demo, primary }: { page: Page; demo: boolean; primary: boolean }) {
  return (
    <details className="source-row" open={primary || undefined}>
      <summary>
        <span className="file-icon">
          <FileText />
        </span>
        <span className="grow">
          <b>{page.kind}</b>
          <small>
            {page.status === 'ok'
              ? page.publishedAt
                ? 'Published ' + date(page.publishedAt, true)
                : 'Publication date unknown'
              : page.status}
          </small>
        </span>
        <ChevronRight className="turn" />
      </summary>
      <div className="source-body">
        <h4>{page.title}</h4>
        {demo ? (
          <small>{page.url} · Fictional source</small>
        ) : (
          <a href={page.url} target="_blank" rel="noreferrer">
            {page.url} <ExternalLink />
          </a>
        )}
        {page.error && (
          <p className="alert">
            <CircleAlert />
            {page.error}
          </p>
        )}
        {page.passages.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>
    </details>
  )
}
const tabs = ['Brief', 'Sources', 'History', 'Notes'] as const
type Tab = (typeof tabs)[number]
export default function Brief({
  account: a,
  data,
  prior,
  open,
  back,
  save,
  refresh,
  busy,
  stop,
}: Props) {
  const [tab, setTab] = useState<Tab>('Brief')
  const [note, setNote] = useState(a.review.note)
  useEffect(() => setNote(a.review.note), [a.review.note])
  const { decision: d, review: r } = a
  const source = d.source === null ? null : a.evidence[d.source]
  const website = (
    <>
      {a.domain}
      {!data.demo && <ArrowUpRight />}
    </>
  )
  const canDraft = !!d.draft && d.status === 'Pursue'
  const locked = prior || busy
  const mark = () => save({ saved: !r.saved }, r.saved ? 'Removed from shortlist' : 'Added to shortlist')
  const jump = (t: Tab) => {
    setTab(t)
    document.querySelector('.brief-scroll')?.scrollTo(0, 0)
  }
  useEffect(() => {
    if (stop) jump(stop.tab)
  }, [stop])
  return (
    <section className="brief panel" aria-label="Account details">
      <button className="mobile-back" onClick={back}>
        <ArrowLeft /> Back to accounts
      </button>
      <div className="brief-head">
        <Logo account={a} />
        <div className="identity grow">
          <h2>{a.name}</h2>
          {data.demo ? (
            <span>{website}</span>
          ) : (
            <a target="_blank" rel="noreferrer" href={'https://' + a.domain}>
              {website}
            </a>
          )}
        </div>
        <div className="head-buttons">
          <Popup
            label="Change priority"
            disabled={locked}
            className="change-priority"
            button={<StatusPill status={d.status} arrow={!prior} />}
          >
            <span className="menu-heading">Set priority</span>
            <Option
              selected={!r.override}
              onClick={() => save({ override: null, watch: '' }, 'Automatic priority restored')}
            >
              Automatic · {a.automatic}
            </Option>
            {statuses.map((status) => (
              <Option
                key={status}
                selected={r.override === status}
                onClick={() => save({ override: status, watch: '' }, 'Priority updated')}
              >
                <StatusPill status={status} />
              </Option>
            ))}
          </Popup>
          {!prior && (
            <button
              className={'icon bookmark' + (r.saved ? ' marked' : '')}
              aria-pressed={r.saved}
              aria-label={r.saved ? 'Remove from shortlist' : 'Add to shortlist'}
              title={r.saved ? 'Remove from shortlist' : 'Add to shortlist'}
              disabled={busy}
              onClick={mark}
            >
              <Bookmark fill={r.saved ? 'currentColor' : 'none'} />
            </button>
          )}
          {!prior && (
            <Popup label="Account actions" className="mini" button={<Ellipsis />}>
              <button onClick={() => open('watch')}>
                <BellPlus />
                Set a watch condition
              </button>
              {!!a.change && (
                <button onClick={() => save({ seen: a.key }, 'Marked as reviewed')}>
                  <Check />
                  Mark reviewed
                </button>
              )}
              <button onClick={() => jump('Notes')}>
                <StickyNote />
                Edit private note
              </button>
              {!data.demo && (
                <>
                  <hr />
                  <button disabled={a.pending} onClick={refresh}>
                    <RefreshCw />
                    Refresh account
                  </button>
                  <button disabled={a.pending} className="red" onClick={() => open('remove')}>
                    <Trash2 />
                    Remove account
                  </button>
                </>
              )}
            </Popup>
          )}
        </div>
      </div>
      <div className="tabs" aria-label="Account sections">
        {tabs.map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => jump(t)}>
            {t}
            {t === 'Sources' && <span className="count">{a.evidence.length}</span>}
            {t === 'Notes' && !!r.note && <span className="note-dot" />}
          </button>
        ))}
      </div>
      <div className="brief-scroll">
        {tab === 'Brief' && (
          <div className="brief-content">
            {!!a.previousGood && (
              <p className="warning">
                <CircleAlert />
                Last usable check on {date(a.previousGood, true)}. See History.
              </p>
            )}
            <div className="kicker">
              <Zap fill="currentColor" />
              {d.status === 'Pursue' ? 'Why now' : 'Assessment'}
              {a.change && (
                <>
                  <span className="tick"></span>
                  <span className="change-text">{a.change}</span>
                </>
              )}
            </div>
            <h3 className="headline">{d.headline}</h3>
            <p className="reason">{d.reason}</p>
            {source && d.quote && (
              <div className="quote">
                <blockquote>“{d.quote}”</blockquote>
                <button onClick={() => jump('Sources')}>
                  <FileText />
                  {source.kind}
                  <span>·</span>
                  {date(source.publishedAt)}
                  <ChevronRight />
                </button>
              </div>
            )}
            {d.uncertainty && (
              <p className="caution">
                <CircleAlert />
                {d.uncertainty}
              </p>
            )}
            {!!r.note && r.watch && (
              <button className="last-note" onClick={() => jump('Notes')}>
                <History />
                <span>
                  <strong>Your watch note</strong> {r.note}
                </span>
                <ChevronRight />
              </button>
            )}
            {!a.pending && (
              <div className="question">
                <div className="kicker">
                  {canDraft ? <MessageSquareText /> : <Lightbulb />}
                  {canDraft ? 'Ask the ' + data.profile.buyer : 'Next step'}
                </div>
                <p>{d.question}</p>
              </div>
            )}
            {a.pending && (
              <p className="in-progress">
                <RefreshCw className="spin" />
                Research in progress
              </p>
            )}
          </div>
        )}
        {tab === 'Sources' && (
          <div className="brief-content">
            <div className="kicker">
              <Building2 />
              Company pages
            </div>
            <p className="hint">
              {a.checkedAt ? 'Checked ' + date(a.checkedAt, true) : 'Waiting for research'} ·{' '}
              {a.evidence.filter((p) => p.status === 'ok').length} of {a.evidence.length} readable
              {data.demo ? ' · Sample data' : ''}
            </p>
            {a.evidence.map((p, i) => (
              <Source page={p} primary={i === d.source} key={p.url + i} demo={data.demo} />
            ))}
          </div>
        )}
        {tab === 'History' && (
          <div className="brief-content">
            <div className="kicker">
              <Clock3 />
              Research history
            </div>
            <p className="hint">Earlier checks are evaluated using the current seller profile.</p>
            {!a.history.length && (
              <p className="muted">The next website check will add a comparison here.</p>
            )}
            {[
              {
                checkedAt: a.checkedAt,
                status: d.status,
                headline: d.headline,
                failed: a.failed,
                source,
                quote: d.quote,
              },
              ...a.history,
            ].map((h, i) => (
              <div className="history" key={i}>
                <div className="row">
                  <b>
                    {h.checkedAt ? date(h.checkedAt, true) : 'Queued'}
                    {!i ? ' · Latest' : ''}
                  </b>
                  <StatusPill status={h.status} />
                </div>
                <h4>{h.headline}</h4>
                {h.quote && <p>“{h.quote}”</p>}
                {h.source &&
                  (data.demo ? (
                    <small>
                      {h.source.kind} · {date(h.source.publishedAt)}
                    </small>
                  ) : (
                    <a href={h.source.url} target="_blank" rel="noreferrer">
                      {h.source.kind} <ExternalLink />
                    </a>
                  ))}
              </div>
            ))}
          </div>
        )}
        {tab === 'Notes' && (
          <div className="brief-content">
            <div className="kicker">
              <StickyNote />
              Private note
            </div>
            <p className="hint">Only used in your {data.profile.name} workspace.</p>
            <textarea
              aria-label="Private note"
              placeholder="What should you remember about this company?"
              rows={5}
              maxLength={3000}
              disabled={prior}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            {!prior && (
              <footer>
                <button
                  className="btn primary"
                  disabled={busy || r.note === note.trim()}
                  onClick={() => save({ note }, 'Note saved')}
                >
                  <Check />
                  Save note
                </button>
              </footer>
            )}
            {r.watch && (
              <div className="summary-box">
                Watching for <b>{r.watch}</b> since {date(r.watchSince, true)}.
                <button
                  className="text-btn"
                  disabled={busy}
                  onClick={() => save({ watch: '', override: null }, 'Watch removed')}
                >
                  <X />
                  Stop watching
                </button>
              </div>
            )}
          </div>
        )}
      </div>
      {!prior && (
        <div className="brief-actions">
          {canDraft && (
            <button className="btn primary" onClick={() => open('draft')}>
              <PenLine />
              Draft outreach
            </button>
          )}
          <button className="btn" onClick={() => open('watch')}>
            <BellPlus />
            {r.watch ? 'Edit watch' : 'Set watch'}
          </button>
          {!canDraft && !!a.change && (
            <button
              className="btn"
              disabled={busy}
              onClick={() => save({ seen: a.key }, 'Marked as reviewed')}
            >
              <Check />
              Reviewed
            </button>
          )}
          {a.checkedAt && (
            <span className="checked">
              <Clock3 />
              Checked {date(a.checkedAt)}
            </span>
          )}
        </div>
      )}
    </section>
  )
}
