import { createHash } from 'node:crypto'
import {
  emptyReview,
  type Account,
  type Workspace,
  type Decision,
  type Review,
  type Profile,
  type Snapshot,
} from './core.js'
import { defaults, demoDate, examplesByDomain, previousDate } from './demo.js'
import { decide } from './decision.js'
import type { Store } from './store.js'
import { crawl } from './research/crawl.js'

export function seed(store: Store) {
  if (store.profiles().length) return
  for (const profile of defaults) store.saveProfile(profile)
  store.saveReview('cloud', 'northstar.example', {
    ...emptyReview(),
    note: 'Revisit when they announce a migration date.',
    watch: 'Kubernetes',
    watchSince: previousDate,
    override: 'Watch',
  })
  for (const domain of ['layers.example', 'orbit.example'])
    store.saveReview('cloud', domain, { ...emptyReview(), saved: true })
}

export function snapshots(store: Store, domain: string, demo: boolean): Snapshot[] {
  return demo ? (examplesByDomain.get(domain) ?? []) : store.snapshots(domain)
}
const usable = (s: Snapshot) => s.pages.some((p) => p.status === 'ok' && p.passages.length > 0)
const hasEvent = (d: Decision) => d.status === 'Pursue' && d.eventKey
const signature = (profile: Profile, d: Decision) =>
  createHash('sha256')
    .update(JSON.stringify([profile, d.status, d.eventKey]))
    .digest('hex')
    .slice(0, 24)
const watched = (review: Review, profile: Profile) => ({ ...profile, signals: [review.watch] })
export function saveReview(
  store: Store,
  domain: string,
  profile: Profile,
  demo: boolean,
  patch: Partial<Pick<Review, 'override' | 'saved' | 'note' | 'watch' | 'seen'>>,
) {
  const current = store.getReview(profile.id, domain)
  const next = { ...current, ...patch }
  if (next.override !== 'Watch') next.watch = ''
  if (next.watch !== current.watch) {
    const checks = snapshots(store, domain, demo)
    next.watchSince = next.watch ? checks[0]?.checkedAt || new Date().toISOString() : ''
    next.known = next.watch
      ? checks.map((s) => decide(s, watched(next, profile), s.checkedAt).eventKey).filter(Boolean)
      : []
  }
  store.saveReview(profile.id, domain, next)
}

export function account(checks: Snapshot[], profile: Profile, review: Review, asOf: string): Account {
  const [latest, ...past] = checks
  const pending = !latest.checkedAt
  const failed = !pending && !usable(latest)
  const previousGood = failed ? past.find(usable) : undefined
  const domain = latest.domain
  const name = previousGood?.name || latest.name
  // Re-evaluate old evidence with the same profile. Editing the offer is not a company event.
  const history = past.map((s) => {
    const d = decide(s, profile, s.checkedAt)
    return {
      checkedAt: s.checkedAt,
      status: d.status,
      headline: d.headline,
      failed: !usable(s),
      source: d.source === null ? null : s.pages[d.source],
      quote: d.quote,
      eventKey: d.eventKey,
    }
  })
  const base = decide(latest, profile, asOf)
  let d = { ...base }
  let change = ''
  const prior = history.find((h) => !h.failed)
  if (hasEvent(base) && !history.some((h) => h.eventKey === base.eventKey)) {
    change = prior
      ? prior.status === 'Pursue'
        ? 'New evidence'
        : 'New opportunity'
      : 'First opportunity'
  }
  if (
    !review.override &&
    prior?.status === 'Pursue' &&
    (base.status === 'Skip' || base.status === 'Watch') &&
    !failed
  )
    change = 'Priority changed'
  const condition = review.watch
  let reopened = false
  if (
    review.override === 'Watch' &&
    condition &&
    latest.checkedAt > review.watchSince &&
    base.status !== 'Skip'
  ) {
    const match = decide(latest, watched(review, profile), asOf)
    const publication = match.source === null ? null : latest.pages[match.source].publishedAt
    if (
      hasEvent(match) &&
      publication &&
      publication >= review.watchSince.slice(0, 10) &&
      !review.known.includes(match.eventKey)
    ) {
      reopened = true
      d = match
      const repeat = past.some(
        (s) =>
          s.checkedAt > review.watchSince &&
          decide(s, watched(review, profile), s.checkedAt).eventKey === match.eventKey,
      )
      change = repeat ? '' : 'Watch condition met'
    }
  }
  if (failed || pending) {
    change = ''
    d = {
      ...d,
      status: 'Verify',
      headline: pending ? 'Research queued' : 'Could not verify this account',
      reason: pending
        ? 'Waiting for the first website check.'
        : latest.pages[0]?.error || 'No readable pages were returned.',
      draft: '',
      rank: 0,
    }
  }
  if (review.override && !reopened && !failed && !pending && !(condition && base.status === 'Skip')) {
    change = ''
    const chosen = review.override
    d = { ...d, status: chosen, rank: chosen === 'Pursue' ? 1 : 0 }
    if (chosen !== base.status || condition) {
      d.headline =
        chosen === 'Watch' && condition
          ? 'Watching for “' + condition + '”'
          : 'Manually marked ' + chosen
      d.reason =
        chosen === 'Watch' && condition
          ? 'A new, dated announcement matching this phrase will bring the account back for review.'
          : 'Your decision takes priority. Research suggests ' +
            base.status.toLowerCase() +
            '. ' +
            base.reason
      d.question = condition
        ? 'Has the company published anything new about ' + condition + '?'
        : 'What would change this decision?'
    }
    if (chosen !== 'Pursue' || base.status !== 'Pursue') d.draft = ''
  }
  const key = signature(profile, d)
  if (key === review.seen) change = ''
  return {
    domain,
    name,
    checkedAt: latest.checkedAt,
    decision: d,
    automatic: base.status,
    review,
    history,
    evidence: latest.pages,
    pending,
    failed,
    previousGood: previousGood?.checkedAt || '',
    change,
    key,
  }
}
const priority = { Pursue: 0, Watch: 1, Verify: 2, Skip: 3 }
export function workspace(store: Store, profileId?: string, demo = false, prior = false): Workspace {
  const saved = store.profiles()
  const profiles = saved.length ? saved : defaults
  const profile = profiles.find((p) => p.id === profileId) || profiles[0]
  const asOf = demo ? (prior ? previousDate : demoDate) : new Date().toISOString()
  const pending = new Set(store.pending())
  const live = store.domains()
  const domains = demo ? [...examplesByDomain.keys()] : live
  const accounts = domains.map((domain) => {
    const checks = snapshots(store, domain, demo)
    const used = demo && prior ? checks.slice(1) : checks
    const review = demo && prior ? emptyReview() : store.getReview(profile.id, domain)
    const row = account(
      used.length ? used : [{ domain, name: domain, pages: [], checkedAt: '' }],
      profile,
      review,
      asOf,
    )
    row.pending = pending.has(domain)
    return row
  })
  accounts.sort(
    (a, b) =>
      priority[a.decision.status] - priority[b.decision.status] ||
      (a.change === 'Watch condition met' ? -1 : 0) - (b.change === 'Watch condition met' ? -1 : 0) ||
      b.decision.rank - a.decision.rank,
  )
  return {
    profile,
    profiles,
    accounts,
    demo,
    pending: pending.size,
    total: live.length,
    canAssist: !!process.env.OPENAI_API_KEY?.trim(),
    asOf,
    nextRefresh: store.nextRefresh(),
  }
}
export async function runCheck(store: Store, domain: string) {
  let result: Snapshot
  try {
    result = await crawl(domain)
  } catch {
    result = {
      domain,
      name: domain,
      checkedAt: new Date().toISOString(),
      pages: [
        {
          kind: 'Homepage',
          status: 'failed',
          title: 'Homepage',
          passages: [],
          publishedAt: null,
          url: 'https://' + domain + '/',
          error: 'Could not complete this website check.',
        },
      ],
    }
  }
  store.finish(result)
}
