import { useRef, useState, type FormEvent } from 'react'
import { ArrowRight, Binoculars, Check, Copy, FileUp, LoaderCircle, Sparkles } from 'lucide-react'
import type { Account, ImportResult, Profile, Review, Workspace } from '../src/core.js'
import { Dialog, hosted, request, message, type Modal } from './ui.js'
import { guide } from './demo-actions.js'

type DialogProps = {
  modal: Modal
  data: Workspace
  params: string
  account?: Account
  close: () => void
  done: (text: string, options?: { profile?: string; live?: boolean; domain?: string }) => void
}
const terms = (value: string) => [
  ...new Set(
    value
      .split(/,|\n/)
      .map((x) => x.trim())
      .filter(Boolean),
  ),
]
function Editor({
  initial,
  save,
  loading,
}: {
  initial?: Profile
  save: (next: Profile) => void
  loading: boolean
}) {
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const field = (name: string) => String(form.get(name) || '').trim()
    save({
      id: initial?.id ?? '',
      name: field('name'),
      offer: field('offer'),
      buyer: field('buyer'),
      signals: terms(field('signals')),
      exclusions: terms(field('exclusions')),
    })
  }
  return (
    <form onSubmit={submit}>
      <p className="hint">
        Set the criteria used to review every account. You can switch profiles without checking the
        websites again.
      </p>
      <div className="fields">
        <label>
          Profile name
          <input
            name="name"
            placeholder="Cloud migration"
            maxLength={80}
            required
            defaultValue={initial?.name}
          />
        </label>
        <label>
          Target buyer
          <input
            name="buyer"
            placeholder="Head of Platform"
            maxLength={80}
            required
            defaultValue={initial?.buyer}
          />
        </label>
      </div>
      <label>
        What you sell
        <textarea
          name="offer"
          placeholder="We help engineering teams move their production services to the cloud."
          rows={3}
          minLength={3}
          required
          maxLength={800}
          defaultValue={initial?.offer}
        />
      </label>
      <label>
        Signals to look for
        <textarea
          name="signals"
          rows={2}
          required
          placeholder="Kubernetes, data center exit"
          defaultValue={initial?.signals.join(', ')}
        />
        <span>
          Enter up to 20 exact phrases, separated by commas. A recent company announcement must also
          describe an action.
        </span>
      </label>
      <label>
        Exclusions <em>Optional</em>
        <input
          name="exclusions"
          placeholder="Vendor freeze, existing supplier only"
          defaultValue={initial?.exclusions.join(', ')}
        />
        <span>Matching company statements take priority over positive signals.</span>
      </label>
      <footer>
        <button className="btn primary" disabled={loading}>
          <Check />
          {initial ? 'Save changes' : 'Create profile'}
        </button>
      </footer>
    </form>
  )
}

export function Forms({ modal, data, params, account: a, close, done }: DialogProps) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [text, setText] = useState('')
  const [preview, setPreview] = useState<ImportResult>()
  const [note, setNote] = useState(a?.review.note || '')
  const [watch, setWatch] = useState(a?.review.watch || '')
  const [draft, setDraft] = useState(a?.decision.draft || '')
  const [confirm, setConfirm] = useState(false)
  const box = useRef<HTMLTextAreaElement>(null)
  const run = async (action: () => Promise<void>) => {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await action()
    } catch (e) {
      setError(message(e))
    } finally {
      setBusy(false)
    }
  }
  const block = <>{busy && <LoaderCircle className="spin" />}</>
  const save = (next: Profile) =>
    run(async () => {
      if (
        !next.signals.length ||
        [...next.signals, ...next.exclusions].some((x) => x.length > 80) ||
        next.signals.length > 20 ||
        next.exclusions.length > 20
      )
        throw new Error('Add a signal. Each list accepts up to 20 phrases of 80 characters or fewer.')
      const profile = await request<Profile>('profile', params, next)
      done('Seller profile saved', { profile: profile.id })
    })
  const submitImport = () =>
    run(async () => {
      const summary = await request<ImportResult>('import', params, { text, confirm: !!preview })
      if (preview && summary.added.length)
        done('Research queued for ' + summary.added.length + ' accounts', {
          live: true,
          domain: summary.added[0],
        })
      else setPreview(summary)
    })
  const saveWatch = () =>
    run(async () => {
      if (!watch.trim()) throw new Error('Add a phrase to watch for.')
      const patch: Partial<Review> = { watch, note, override: 'Watch' }
      await request('review', params, { domain: a?.domain, patch })
      done('Watch condition saved', { domain: a?.domain })
    })
  const title = {
    new: 'New seller profile',
    edit: 'Edit seller profile',
    import: 'Import accounts',
    watch: 'Set a watch condition',
    draft: 'Outreach draft',
    remove: 'Remove account?',
    refresh: 'Refresh accounts',
    help: 'About this workspace',
  }[modal!]
  return (
    <Dialog
      title={title}
      close={() => {
        if (!busy) close()
      }}
    >
      {(modal === 'new' || modal === 'edit') && (
        <Editor initial={modal === 'edit' ? data.profile : undefined} save={save} loading={busy} />
      )}
      {modal === 'import' && (
        <>
          <p className="hint">
            Add company websites to your local workspace. Sample accounts stay separate. Research uses
            public pages and requires no API key.
          </p>
          <div className="upload">
            <FileUp />
            <span>
              <b>Choose a CSV or text file</b>
              <small>Domain or website column · 500 KB max</small>
            </span>
            <input
              aria-label="Upload account file"
              type="file"
              accept=".csv,.txt,text/csv"
              onChange={(e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (!file) return
                void run(async () => {
                  if (file.size > 512000) throw new Error('Choose a file smaller than 500 KB.')
                  setPreview(undefined)
                  setText(await file.text())
                })
              }}
            />
          </div>
          <label>
            Or paste domains
            <textarea
              required
              rows={5}
              placeholder={'stripe.com\nlinear.app\nvercel.com'}
              value={text}
              maxLength={512000}
              onChange={(e) => {
                setText(e.target.value)
                setPreview(undefined)
                setError('')
              }}
            />
            <span>One website per line. Import up to 100 new accounts at once.</span>
          </label>
          {preview && (
            <div className="summary-box" role="status">
              <b>{preview.added.length} new</b> · {preview.duplicates.length}{' '}
              {preview.duplicates.length === 1 ? 'duplicate' : 'duplicates'} · {preview.invalid.length}{' '}
              invalid
              {!!preview.added.length && (
                <p>
                  {preview.added.slice(0, 4).join(', ')}
                  {preview.added.length > 4 ? ' and ' + (preview.added.length - 4) + ' more' : ''}
                </p>
              )}
              {!!preview.invalid.length && (
                <details>
                  <summary>Skipped rows</summary>
                  {preview.invalid.join(', ')}
                </details>
              )}
              {!!preview.duplicates.length && (
                <details>
                  <summary>Already included</summary>
                  {preview.duplicates.join(', ')}
                </details>
              )}
            </div>
          )}
          <footer>
            <button
              className="btn primary"
              disabled={busy || !text.trim() || preview?.added.length === 0}
              onClick={submitImport}
            >
              {block}
              {preview ? 'Start research' : 'Preview import'}
              <ArrowRight />
            </button>
          </footer>
        </>
      )}
      {modal === 'watch' && a && (
        <>
          <p className="hint">
            Move {a.name} to Watch. A future check can bring it back to Pursue when a new, dated company
            statement describes an action involving this phrase.
          </p>
          <label>
            Watch phrase
            <input
              value={watch}
              maxLength={80}
              onChange={(e) => setWatch(e.target.value)}
              placeholder={data.profile.signals[0]}
            />
            <span>Use one exact phrase that might appear on the company’s site.</span>
          </label>
          <label>
            Private note
            <textarea
              rows={3}
              value={note}
              maxLength={3000}
              placeholder="What would make this account worth another look?"
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
          {data.demo && (
            <p className="hint">
              Sample accounts have fixed snapshots. Monitoring is available for imported websites.
            </p>
          )}
          <footer>
            <button className="btn primary" disabled={busy || !watch.trim()} onClick={saveWatch}>
              {block}
              <Binoculars />
              Save watch
            </button>
          </footer>
        </>
      )}
      {modal === 'draft' && a && (
        <>
          <p className="hint">
            {a.name} · {data.profile.buyer}
          </p>
          <div className="summary-box">“{a.decision.quote}”</div>
          <label>
            Message
            <textarea ref={box} value={draft} onChange={(e) => setDraft(e.target.value)} rows={6} />
            <span>Review before using. Edits are temporary. No message will be sent.</span>
          </label>
          {confirm && (
            <p className="hint">
              One paid API call sends the company name, offer, buyer role and quoted passage to OpenAI.
              This will replace your draft.
            </p>
          )}
          <footer>
            {data.canAssist && (
              <button
                className="btn"
                disabled={busy}
                onClick={() =>
                  confirm
                    ? run(async () => {
                        const copy = await request<{ draft: string }>('assist', params, {
                          domain: a.domain,
                          confirm: true,
                        })
                        setDraft(copy.draft)
                        setConfirm(false)
                      })
                    : setConfirm(true)
                }
              >
                {busy ? block : <Sparkles />}
                {confirm ? 'Confirm request' : 'Refine with AI'}
              </button>
            )}
            <button
              className="btn primary"
              disabled={busy || !draft.trim()}
              onClick={() =>
                run(async () => {
                  try {
                    await navigator.clipboard.writeText(draft)
                    done('Draft copied')
                  } catch {
                    box.current?.select()
                    throw new Error('Copy the selected text with your keyboard.')
                  }
                })
              }
            >
              <Copy />
              Copy draft
            </button>
          </footer>
        </>
      )}
      {modal === 'refresh' && (
        <>
          <p className="hint">
            Check all {data.total} imported websites for new evidence. Saved notes and decisions stay in
            place.
          </p>
          <div className="summary-box">
            <b>Weekly refresh {data.nextRefresh ? 'on' : 'off'}</b>
            <p>
              {data.nextRefresh
                ? 'Next check on ' + new Date(data.nextRefresh).toLocaleString() + '. '
                : ''}
              Checks run every seven days while the local server is running. If it’s offline, one
              catch-up runs on restart. No AI calls or emails.
            </p>
            <button
              className="text-btn"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await request('weekly', params, { enabled: !data.nextRefresh })
                  done(data.nextRefresh ? 'Weekly refresh disabled' : 'Weekly refresh enabled')
                })
              }
            >
              {data.nextRefresh ? 'Disable weekly refresh' : 'Enable weekly refresh'}
            </button>
          </div>
          <footer>
            <button
              className="btn primary"
              disabled={busy || !!data.pending}
              onClick={() =>
                run(async () => {
                  await request('refresh', params, {})
                  done('Research queued')
                })
              }
            >
              {data.pending ? data.pending + ' pending' : 'Refresh now'}
            </button>
          </footer>
        </>
      )}
      {modal === 'remove' && a && (
        <>
          <p className="hint">
            Remove {a.domain} and its saved evidence and notes from every seller profile? This cannot be
            undone.
          </p>
          <footer>
            <button className="btn" onClick={close}>
              Cancel
            </button>
            <button
              className="btn danger"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await request('remove', params, { domain: a.domain })
                  done('Account removed')
                })
              }
            >
              Remove permanently
            </button>
          </footer>
        </>
      )}
      {modal === 'help' && (
        <div className="help">
          {hosted ? (
            <>
              <h3>Try the sample accounts</h3>
              <p>
                Use the date menu to compare two weeks. Switch seller profiles to see how the same
                announcements affect a different offer. Your edits stay in this browser tab.
              </p>
            </>
          ) : (
            <>
              <h3>Research your own list</h3>
              <p>
                Choose or create a seller profile, then import public company domains. The demo uses
                fictional accounts and two fixed review dates.
              </p>
            </>
          )}
          <h3>How priorities work</h3>
          <p>
            Pursue requires recent, dated activity matching your signals. Watch means there’s no timely
            match. Verify flags uncertain evidence. Skip reflects exclusions. Your own decision overrides
            the suggestion.
          </p>
          {hosted ? (
            <>
              <h3>Use your own accounts</h3>
              <p>
                Real website research, imports and scheduled checks are available in the{' '}
                <a href={guide} target="_blank" rel="noreferrer">
                  local app
                </a>
                . This demo uses fictional data and never sends messages.
              </p>
            </>
          ) : (
            <>
              <h3>What changes</h3>
              <p>
                Refresh imported accounts manually or enable weekly checks. Reviews and notes stay on
                this computer, separate for each seller profile. This tool never sends email.
              </p>
            </>
          )}
        </div>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </Dialog>
  )
}
