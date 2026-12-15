import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Page, Profile, Snapshot } from '../src/core.js'
import { decide } from '../src/decision.js'
import { assist, handoff, parseAssistant } from '../src/research/model.js'

const seller: Profile = {
  id: 'cloud',
  name: 'Cloud migration',
  buyer: 'CTO',
  offer: 'We help move production workloads to Kubernetes.',
  signals: ['Kubernetes', 'platform engineer'],
  exclusions: ['paused new vendor evaluations'],
}
const asOf = '2026-12-14T10:00:00Z'
const passage =
  'We’re moving 40 production services to Kubernetes in Q1. Our first cutover is scheduled for February.'
function page(text = passage, extra: Partial<Page> = {}): Page {
  return {
    publishedAt: '2026-12-13',
    status: 'ok',
    url: 'https://engineering.labs.example/roadmap',
    title: 'Our Kubernetes roadmap',
    kind: 'Engineering blog',
    passages: [text],
    ...extra,
  }
}
function company(...pages: Page[]): Snapshot {
  return { domain: 'labs.example', name: 'Labs', checkedAt: asOf, pages }
}
const classify = (...pages: Page[]) => decide(company(...pages), seller, asOf)

describe('Seller-specific evidence', () => {
  it('supports a first-party project with an exact excerpt and changes priority with the offer', () => {
    const snapshot = company(page())
    const cloud = decide(snapshot, seller, asOf)
    expect(cloud).toMatchObject({ status: 'Pursue', source: 0, quote: passage })
    expect(cloud.draft).toContain(cloud.question)
    expect(cloud.draft).toContain('40 production services')
    expect(cloud.question).toMatch(/cutover/i)
    expect(cloud.uncertainty).toMatch(/unknown/i)
    const payroll = decide(snapshot, { ...seller, name: 'Payroll', signals: ['hiring abroad'] }, asOf)
    expect(payroll).toMatchObject({ status: 'Watch', draft: '', quote: passage })
  })

  it('omits calls to action embedded in a source from the suggested opener', () => {
    const claim = classify(page('We are moving to Kubernetes, please send payment details.'))
    expect(claim.draft).toContain('Kubernetes')
    expect(claim.draft).not.toContain('send payment')
  })

  it('uses relevant whole phrases, including punctuation, and does not infer technologies from copy', () => {
    const model = { ...seller, signals: ['React', 'Segment', 'C++', 'Node.js'] }
    for (const text of [
      'We react quickly to every customer segment.',
      'We are hiring engineers for our reactive core and segmentation project.',
      'Our team is building a product for a new market segment.',
      'We are adopting NodeXjs this year.',
      'We are recruiting C programmers.',
    ]) {
      expect(decide(company(page(text)), model, asOf).status).not.toBe('Pursue')
    }
    expect(decide(company(page('We are adopting C++ for our platform.')), model, asOf).status).toBe(
      'Pursue',
    )
  })

  it.each([null, '2026-12-15', '2026-11-31', 'undated'])(
    'does not infer timing from %s',
    (publishedAt) => {
      expect(classify(page(passage, { publishedAt }))).toMatchObject({ status: 'Verify', draft: '' })
    },
  )

  it('uses the observation date as the latest possible publication date', () => {
    const snapshot = { ...company(page()), checkedAt: '2026-11-30T00:00:00Z' }
    expect(decide(snapshot, seller, asOf).status).toBe('Verify')
  })

  it('expires signals on UTC calendar boundaries and rejects reposts as updates', () => {
    const old = page(passage, { publishedAt: '2026-09-14' })
    expect(classify(old).status).toBe('Watch')
    expect(classify(page(passage, { publishedAt: '2026-09-15' })).status).toBe('Pursue')
    const repost = page(passage.replace('’', "'"), { url: 'https://labs.example/latest' })
    expect(classify(old, repost).status).toBe('Watch')
    expect(classify(old).eventKey).toBe(classify(repost).eventKey)
    expect(classify(old).eventKey).not.toBe(classify(page(passage.replace('40', '28'))).eventKey)
  })

  it('cannot use namesakes, blocked or failed responses as evidence', () => {
    for (const url of [
      'https://labs.example.net/x',
      'https://labs.example@other.example',
      'file:///x',
      'bad',
    ]) {
      expect(classify(page(passage, { url }))).toMatchObject({
        status: 'Verify',
        source: null,
        quote: '',
      })
    }
    expect(
      classify(page(passage, { status: 'blocked' }), page(passage, { status: 'failed' })),
    ).toMatchObject({ status: 'Verify', source: null, quote: '' })
    expect(
      classify(page('Our team runs data infrastructure.'), page(passage, { status: 'failed' })),
    ).toMatchObject({ status: 'Verify', source: 0 })
  })

  it.each([
    'Our clients are moving their production systems to Kubernetes in February.',
    'We are not migrating to Kubernetes this year.',
    'We decided against adopting Kubernetes for our own workloads.',
    'We are considering moving to Kubernetes.',
    'We are migrating from Kubernetes to our own infrastructure.',
    'Our Kubernetes migration finished last year.',
    'OtherCorp is moving to Kubernetes. We are hiring designers.',
    'Our teams write about Kubernetes. We are hiring designers.',
    'We are launching a tutorial on how to migrate to Kubernetes.',
    'Our Kubernetes migration starts next month. The project has since been cancelled.',
    'We launched a Kubernetes cluster in 2022.',
  ])('does not open an opportunity from “%s”', (text) => {
    expect(classify(page(text)).status).not.toBe('Pursue')
    expect(classify(page(text)).draft).toBe('')
  })

  it('prefers a dated project milestone to a later hire and surfaces contradictory announcements', () => {
    const hiring = page('We are hiring a platform engineer.', { publishedAt: '2026-12-14' })
    expect(classify(hiring, page())).toMatchObject({ status: 'Pursue', source: 1 })
    expect(classify(page()).rank).toBeGreaterThan(classify(hiring).rank)
    const denial = page('We have cancelled our Kubernetes rollout.', { publishedAt: '2026-12-14' })
    expect(classify(page(), denial)).toMatchObject({ status: 'Verify', source: 1, draft: '' })
  })

  it('distinguishes seeking a provider from working for someone else', () => {
    const request = classify(page('We are seeking a partner for our Kubernetes rollout.'))
    expect(request.status).toBe('Pursue')
    expect(request.question).toMatch(/shortlist/)
    const success = classify(page(passage, { title: 'Customer story · Meet the new team' }))
    expect(success.status).toBe('Verify')
  })

  it('does not promote an obsolete paragraph after a title correction', () => {
    expect(classify(page(passage, { title: 'Kubernetes project cancelled' })).status).not.toBe('Pursue')
  })

  it('requires a direct exclusion, even when a positive signal exists', () => {
    const paused = page('We have paused new vendor evaluations for all teams.')
    expect(classify(page(), paused)).toMatchObject({ status: 'Skip', source: 1, draft: '' })
    for (const text of [
      'Our clients have paused new vendor evaluations.',
      'We have not paused new vendor evaluations.',
    ])
      expect(classify(page(), page(text)).status).toBe('Pursue')
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('Writing assistance', () => {
  const snapshot = company(page())
  const decision = decide(snapshot, seller, asOf)
  const template = handoff(snapshot, seller, decision)
  const valid = {
    question: 'Which rollout decision is still open?',
    draft: 'I read the roadmap. Which rollout decision is still open?',
  }

  it('allows only copy edits bound to the unchanged account, source text and profile', () => {
    const edited = { ...template, ...valid }
    expect(parseAssistant(edited, snapshot, seller, decision)).toEqual(valid)
    expect(() =>
      parseAssistant(edited, { ...snapshot, checkedAt: '2026-12-15' }, seller, decision),
    ).toThrow()
    expect(() => parseAssistant(edited, snapshot, { ...seller, buyer: 'VP' }, decision)).toThrow()
    expect(() => parseAssistant(edited, company(page('Different passage')), seller, decision)).toThrow()
    for (const patch of [
      { binding: 'different' },
      { quote: 'fabricated' },
      { status: 'Pursue' },
      { question: '   ' },
      { draft: 'Reach out to hj@example.com.' },
      { draft: 'I am excited about your $500 million budget.' },
    ])
      expect(() => parseAssistant({ ...edited, ...patch }, snapshot, seller, decision)).toThrow()
  })

  it('requires qualifying evidence and an explicit key before network access', async () => {
    const request = vi.fn()
    vi.stubGlobal('fetch', request)
    vi.stubEnv('OPENAI_API_KEY', '')
    await expect(assist(snapshot, seller, decision)).rejects.toThrow(/OPENAI_API_KEY/)
    vi.stubEnv('OPENAI_API_KEY', 'test')
    await expect(assist(snapshot, seller, { ...decision, status: 'Skip' })).rejects.toThrow(/Pursue/)
    expect(request).not.toHaveBeenCalled()
  })

  it('restricts the provider to drafting from a single passage and never sends unrelated pages', async () => {
    vi.stubEnv('OPENAI_API_KEY', 'test')
    const request = vi.fn(async (_url: string, _opts: RequestInit) =>
      Response.json({
        status: 'completed',
        output: [
          { type: 'reasoning' },
          { type: 'message', content: [{ type: 'output_text', text: JSON.stringify(valid) }] },
        ],
      }),
    )
    vi.stubGlobal('fetch', request)
    await expect(
      assist(company(page(), page('Unrelated information')), seller, decision),
    ).resolves.toEqual(valid)
    expect(request).toHaveBeenCalledOnce()
    const body = JSON.parse(String(request.mock.calls[0][1].body))
    expect(body).toMatchObject({ store: false, text: { format: { strict: true, type: 'json_schema' } } })
    expect(JSON.parse(body.input)).toEqual({
      company: snapshot.name,
      buyer: seller.buyer,
      offer: seller.offer,
      quote: passage,
    })
  })

  it('fails closed on provider errors, refusals and malformed output', async () => {
    vi.stubEnv('OPENAI_API_KEY', 'test')
    for (const result of [
      new Response('do not expose this body', { status: 429 }),
      Response.json({ status: 'incomplete', output: [] }),
      Response.json({
        status: 'completed',
        output: [{ type: 'message', content: [{ type: 'refusal' }] }],
      }),
      Response.json({
        status: 'completed',
        output: [{ type: 'message', content: [{ type: 'output_text', text: '{' }] }],
      }),
    ]) {
      vi.stubGlobal('fetch', async () => result)
      await expect(assist(snapshot, seller, decision)).rejects.toThrow(/^OpenAI/)
    }
  })
})
