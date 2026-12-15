import { get } from 'node:http'
import { parse } from 'csv-parse/sync'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Profile, Workspace } from '../src/core.js'
import { serve } from '../src/server.js'
import { Store } from '../src/store.js'
import { seed } from '../src/workspace.js'

let app: Awaited<ReturnType<typeof serve>>
let store: Store
let passage: string
const domain = 'acme.dev'
const published = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10)

// Exercise the real queue and persistence with a controlled, entirely offline check.
const check = vi.fn(async (db: Store, target: string) => {
  await Promise.resolve()
  const n = db.snapshots(target).length
  db.finish({
    domain: target,
    name: 'Acme',
    checkedAt: new Date(Date.parse(published) + n * 1000).toISOString(),
    pages: [
      {
        url: 'https://' + target + '/news',
        title: 'Operations update',
        kind: 'Company news',
        status: passage ? 'ok' : 'failed',
        publishedAt: passage ? published : null,
        passages: passage ? [passage] : [],
      },
    ],
  })
})

beforeEach(async () => {
  check.mockClear()
  passage = 'Our operations team manages the regional office.'
  store = new Store(':memory:')
  seed(store)
  app = await serve(store, 0, false, check)
})

afterEach(async () => {
  await app.close()
  store.close()
})

const request = (path: string) => fetch(app.url + '/api/' + path)
const post = (path: string, body: unknown, origin = app.url) =>
  fetch(app.url + '/api/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: origin },
    body: JSON.stringify(body),
  })
async function view(query = ''): Promise<Workspace> {
  const res = await request('workspace' + query)
  expect(res.status).toBe(200)
  expect(res.headers.get('cache-control')).toBe('no-store')
  return res.json()
}
async function save(patch: object) {
  const res = await post('review?profile=cloud', { domain, patch })
  expect(res.status).toBe(200)
}

it('separates sample, historical, seller and live workspace data', async () => {
  const demo = '?demo=1&profile=cloud'
  const northstar = 'northstar.example'
  const sample = await view(demo)
  const account = sample.accounts.find((a) => a.domain === northstar)
  expect(account?.decision.status).toBe('Pursue')
  expect(account?.change).toBe('Watch condition met')
  expect(
    (await view(demo + '&prior=1')).accounts.find((a) => a.domain === northstar)?.decision.status,
  ).toBe('Watch')
  const review = { domain: northstar, patch: { saved: true, note: 'Verify budget', seen: account?.key } }
  expect((await post('review' + demo + '&prior=1', review)).status).toBe(400)
  expect((await post('review' + demo, review)).status).toBe(200)
  expect((await view(demo)).accounts.find((a) => a.domain === northstar)).toMatchObject({
    review: { note: 'Verify budget', saved: true },
    change: '',
  })
  const payroll = await view('?demo=1&profile=payroll')
  expect(payroll.accounts.find((a) => a.domain === northstar)).toMatchObject({
    decision: { status: 'Watch' },
    review: { note: '', saved: false },
  })
  expect((await view()).accounts).toEqual([])
  expect(check).not.toHaveBeenCalled()
})

it('previews normalized CSV domains and starts only confirmed public account checks', async () => {
  const text = [
    'Company,Website',
    'Acme,https://WWW.ACME.dev/pricing',
    'Acme,acme.dev',
    'Local,127.0.0.1',
    'Fixture,foo.example',
  ].join('\n')
  const result = await post('import', { text })
  expect(await result.json()).toEqual({
    added: [domain],
    duplicates: [domain],
    invalid: ['127.0.0.1', 'foo.example'],
  })
  expect((await view()).total).toBe(0)
  expect(check).not.toHaveBeenCalled()
  expect((await post('import', { text, confirm: true })).status).toBe(200)
  expect((await view()).accounts).toMatchObject([
    { domain, pending: false, decision: { status: 'Watch' } },
  ])
  expect((await post('import', { text, confirm: true })).status).toBe(200)
  expect(check).toHaveBeenCalledExactlyOnceWith(store, domain)
  expect((await post('refresh', { domain: 'unlisted.dev' })).status).toBe(400)
  expect((await post('review?profile=cloud', { domain, patch: { known: [] } })).status).toBe(400)
  expect((await post('remove?profile=cloud', { domain })).status).toBe(200)
  expect((await view()).accounts).toEqual([])
})

it('reopens only on a new watched event and suppresses duplicate alerts and failed checks', async () => {
  await post('import', { text: domain, confirm: true })
  await save({ override: 'Watch', watch: 'edge cluster', saved: true, note: 'Discuss rollout' })
  const refresh = async () => {
    expect((await post('refresh', { domain })).status).toBe(200)
    return (await view()).accounts[0]
  }
  expect((await refresh()).change).toBe('')
  passage = 'We are launching an edge cluster next quarter.'
  const reopened = await refresh()
  expect(reopened).toMatchObject({
    automatic: 'Watch',
    review: { saved: true, note: 'Discuss rollout' },
    decision: { status: 'Pursue', quote: passage },
    change: 'Watch condition met',
  })
  expect(await (await request('export?scope=changes')).text()).toContain(domain)
  expect(await refresh()).toMatchObject({ decision: { status: 'Pursue' }, change: '' })
  expect(await (await request('export?scope=changes')).text()).not.toContain(domain)
  passage = ''
  const unavailable = await refresh()
  expect(unavailable).toMatchObject({ failed: true, change: '', decision: { draft: '' } })
  expect(unavailable.previousGood).toBe(unavailable.history[0].checkedAt)
  expect(unavailable.history[0].source?.passages).toContain(
    'We are launching an edge cluster next quarter.',
  )
  expect(check).toHaveBeenCalledTimes(5)
})

it('evaluates saved evidence under a new profile without crawling again', async () => {
  passage = 'We are hiring a marketing manager this quarter.'
  await post('import', { text: domain, confirm: true })
  const criteria = {
    name: 'Agency',
    buyer: 'Head of marketing',
    offer: 'Launch support',
    signals: ['marketing manager'],
    exclusions: [],
  }
  const created = await post('profile', criteria)
  expect(created.status).toBe(200)
  const profile: Profile = await created.json()
  expect((await post('profile', criteria)).status).toBe(400)
  expect((await post('profile', { ...profile, signals: [] })).status).toBe(400)
  expect((await view('?profile=' + profile.id)).accounts[0].decision.status).toBe('Pursue')
  expect((await view('?profile=cloud')).accounts[0].decision.status).toBe('Watch')
  expect(check).toHaveBeenCalledTimes(1)
})

it('keeps a watched account quiet for evidence the seller has already seen and for active exclusions', async () => {
  passage = 'We are migrating to Kubernetes next quarter.'
  await post('import', { text: domain, confirm: true })
  expect((await view()).accounts[0].decision.status).toBe('Pursue')
  await save({ override: 'Watch', watch: 'Kubernetes' })
  await post('refresh', { domain })
  expect((await view()).accounts[0]).toMatchObject({ decision: { status: 'Watch' }, change: '' })
  passage = 'We will move to Kubernetes in February. We have paused new vendor evaluations.'
  await post('refresh', { domain })
  expect((await view()).accounts[0]).toMatchObject({
    automatic: 'Skip',
    change: '',
    decision: { draft: '' },
  })
})

it('resumes unfinished work on startup without repeating completed checks', async () => {
  await post('import', { text: domain, confirm: true })
  await app.close()
  const pending = Array.from({ length: 7 }, (_, i) => 'account' + i + '.dev')
  store.enqueue(pending)
  let active = 0
  let peak = 0
  app = await serve(store, 0, false, async (db, target) => {
    peak = Math.max(peak, ++active)
    try {
      await check(db, target)
    } finally {
      active--
    }
  })
  await vi.waitFor(() => expect(store.pending()).toEqual([]))
  expect(peak).toBeLessThanOrEqual(3)
  expect((await view()).accounts).toHaveLength(pending.length + 1)
  expect(check).toHaveBeenCalledTimes(pending.length + 1)
  expect(store.snapshots(domain)).toHaveLength(1)
})

it('exports only selected accounts with their source, date, quoted text and escaped seller notes', async () => {
  passage = 'We will move to Kubernetes in Q1.'
  await post('import', { text: domain + ',other.dev', confirm: true })
  await save({ saved: true, note: '=1+1,"note"\nsecond line' })
  const exported = await request('export?profile=cloud&scope=shortlist')
  expect(exported.headers.get('content-type')).toContain('text/csv')
  expect(exported.headers.get('content-disposition')).toContain('accounts.csv')
  const rows = parse(await exported.text(), { columns: true, bom: true })
  expect(rows).toMatchObject([
    {
      Domain: domain,
      Decision: 'Pursue',
      Quote: passage,
      Published: published,
      'Source URL': 'https://acme.dev/news',
      'Seller notes': '\'=1+1,"note"\nsecond line',
    },
  ])
})

it('rejects invalid hosts, foreign origins and cross-site form submissions', async () => {
  const status = await new Promise<number | undefined>((resolve, reject) => {
    get(app.url + '/api/workspace', { headers: { Host: 'invalid.example' } }, (res) => {
      res.resume()
      resolve(res.statusCode)
    }).once('error', reject)
  })
  expect(status).toBe(403)
  const data = { text: domain, confirm: true }
  expect((await post('import', data, 'https://untrusted.example')).status).toBe(403)
  expect(
    (await fetch(app.url + '/api/import', { method: 'POST', body: JSON.stringify(data) })).status,
  ).toBe(400)
  expect(check).not.toHaveBeenCalled()
  expect((await view()).total).toBe(0)
})

it('keeps weekly refresh optional and catches up a missed check on restart', async () => {
  expect((await view()).nextRefresh).toBeNull()
  expect((await post('weekly', { enabled: true })).status).toBe(400)
  await post('import', { text: domain, confirm: true })
  expect((await post('weekly?demo=1', { enabled: true })).ok).toBe(false)
  expect((await post('weekly', { enabled: true })).ok).toBe(true)
  expect((await view()).nextRefresh).toBeGreaterThan(Date.now() + 6 * 86_400_000)
  await app.close()
  store.weekly(true, Date.now() - 10 * 86_400_000)
  app = await serve(store, 0, false, check)
  await vi.waitFor(() => expect(store.pending()).toEqual([]))
  expect(check).toHaveBeenCalledTimes(2)
  expect((await post('weekly', { enabled: false })).status).toBe(200)
  expect((await view()).nextRefresh).toBeNull()
})

it('exports the visible filtered subset in its requested order', async () => {
  const rows = parse(
    await (await request('export?demo=1&profile=cloud&filter=Pursue&sort=Name')).text(),
    { columns: true, bom: true },
  )
  expect(rows).toMatchObject(
    ['Layers', 'Meridian', 'Northstar Labs', 'Orbit Logistics'].map((Company) => ({ Company })),
  )
  const one = parse(await (await request('export?demo=1&search=Layers')).text(), {
    columns: true,
    bom: true,
  })
  expect(one).toHaveLength(1)
})
