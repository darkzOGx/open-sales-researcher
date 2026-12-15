export type Status = 'Pursue' | 'Watch' | 'Verify' | 'Skip'
export type Profile = {
  id: string
  name: string
  offer: string
  buyer: string
  signals: string[]
  exclusions: string[]
}
export type Page = {
  url: string
  title: string
  kind: string
  status: 'ok' | 'blocked' | 'failed'
  publishedAt: string | null
  passages: string[]
  error?: string
}
export type Snapshot = { domain: string; name: string; checkedAt: string; pages: Page[] }
export type Decision = {
  status: Status
  headline: string
  reason: string
  uncertainty: string
  question: string
  draft: string
  source: number | null
  quote: string
  eventKey: string
  rank: number
}
export type Review = {
  saved: boolean
  note: string
  override: Status | null
  watch: string
  watchSince: string
  known: string[]
  seen: string
}
export const emptyReview = (): Review => ({
  saved: false,
  note: '',
  override: null,
  watch: '',
  watchSince: '',
  known: [],
  seen: '',
})

export type Check = {
  checkedAt: string
  status: Status
  headline: string
  failed: boolean
  source: Page | null
  quote: string
}
export type Account = {
  domain: string
  name: string
  checkedAt: string
  decision: Decision
  automatic: Status
  review: Review
  evidence: Page[]
  history: Check[]
  pending: boolean
  failed: boolean
  previousGood: string
  change: string
  key: string
}
export type Workspace = {
  profiles: Profile[]
  profile: Profile
  accounts: Account[]
  demo: boolean
  pending: number
  total: number
  canAssist: boolean
  asOf: string
  nextRefresh: number | null
}
export type ImportResult = { added: string[]; duplicates: string[]; invalid: string[] }
export type Filter = Status | 'All'
export function resultList(rows: Account[], filter: Filter, query: string, sort: string) {
  const q = query.trim().toLowerCase()
  const filtered = rows.filter(
    (a) =>
      (filter === 'All' || a.decision.status === filter) &&
      (!q ||
        [a.name, a.domain, a.decision.headline, a.decision.quote, a.review.note].some((x) =>
          x.toLowerCase().includes(q),
        )),
  )
  if (sort === 'Name') filtered.sort((a, b) => a.name.localeCompare(b.name))
  if (sort === 'Recent evidence')
    filtered.sort((a, b) => {
      const stamp = (r: Account) =>
        r.decision.source === null ? '' : r.evidence[r.decision.source].publishedAt || ''
      return stamp(b).localeCompare(stamp(a))
    })
  return filtered
}
