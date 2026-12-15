import { EventEmitter } from 'node:events'
import { Readable } from 'node:stream'
import type { LookupFunction } from 'node:net'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { crawl, normalizeDomain } from '../src/research/crawl.js'
import { publicAddress } from '../src/research/public-web.js'

// Replace both the DNS and TLS boundaries. No test may contact an external site.
const { get, lookup } = vi.hoisted(() => ({ get: vi.fn(), lookup: vi.fn() }))
vi.mock('node:https', () => ({ get }))
vi.mock('node:dns', () => ({ lookup }))

type Response = { status?: number; body?: string; headers?: Record<string, string> }
type Request = { lookup: LookupFunction; headers: Record<string, string> }
const routes = new Map<string, Response>()
const root = 'https://acme.dev/'
const requests: string[] = []
beforeEach(() => {
  get.mockReset()
  lookup.mockReset()
  requests.length = 0
  routes.clear()
  routes.set(root + 'robots.txt', { status: 404 })
  lookup.mockImplementation((_host, _options, done) => done(null, [{ address: '8.8.8.8', family: 4 }]))
  get.mockImplementation((url: URL, options: Request, done: (response: Readable) => void) => {
    const req = new EventEmitter()
    queueMicrotask(() =>
      options.lookup(url.hostname, { all: true }, (error) => {
        if (error) return req.emit('error', error)
        requests.push(url.href)
        const route = routes.get(url.href) ?? { status: 404 }
        const stream = Readable.from([Buffer.from(route.body ?? '')])
        done(
          Object.assign(stream, {
            statusCode: route.status ?? 200,
            headers: { 'content-type': 'text/html; charset=utf-8', ...route.headers },
          }),
        )
      }),
    )
    return req
  })
})

describe('account boundaries', () => {
  it('canonicalizes web addresses to domains', () => {
    expect(normalizeDomain(' HTTP://WWW.Acme.DEV./pricing?q=1 ')).toBe('acme.dev')
    expect(normalizeDomain('acme.dev')).toBe('acme.dev')
    expect(normalizeDomain('https://Bücher.de')).toBe('xn--bcher-kva.de')
  })

  it.each([
    '',
    'localhost',
    'intranet.local',
    'northstar.example',
    'example.com',
    'company.invalid',
    'example.org',
    'a.',
    '0x7f000001',
    '127.1',
    '[::1]',
    '8.8.8.8',
    '//acme.dev',
    'https://person:secret@acme.dev',
    'acme.dev:8888',
    'file:///etc',
    'ftp://acme.dev',
    'https://one..dev',
    'mailto:user@acme.dev',
    'broken-.com',
    'a .dev',
  ])('rejects %s', (input) => {
    expect(() => normalizeDomain(input)).toThrow()
  })

  it.each([
    'localhost',
    '127.0.0.1',
    '169.254.169.254',
    '192.168.10.1',
    '10.0.0.1',
    '100.64.0.1',
    '0.0.0.0',
    '172.16.0.1',
    '192.0.2.1',
    '203.0.113.9',
    '168.63.129.16',
    '224.0.0.1',
    '::1',
    '::ffff:127.0.0.1',
    '::192.168.0.2',
    '64:ff9b::10',
    'fc00::1',
    '2001:db8::1',
    '2002::2',
    'fe80::1%lo',
    '3fff::1',
  ])('does not route %s', (address) => {
    expect(publicAddress(address)).toBe(false)
  })

  it('accepts public IPs in DNS replies and rejects mixed public/private answers on the next hop', async () => {
    expect(publicAddress('8.8.4.4')).toBe(true)
    expect(publicAddress('2606:4700:4700::1111')).toBe(true)
    lookup.mockImplementationOnce((_host, _opts, done) =>
      done(null, [{ address: '8.8.8.8', family: 4 }]),
    )
    lookup.mockImplementationOnce((_host, _opts, done) =>
      done(null, [
        { address: '8.8.8.8', family: 4 },
        { address: '127.0.0.1', family: 4 },
      ]),
    )
    const snapshot = await crawl('acme.dev')
    expect(requests).toEqual([root + 'robots.txt'])
    expect(snapshot.pages[0].status).toBe('blocked')
  })
})

describe('evidence snapshots', () => {
  it('does not follow a customer story that mentions an engineering initiative', async () => {
    routes.set(root, {
      body: '<h1>Developer tools</h1><a href="/customers/acme">Engineering news</a><a href="/customers">Stories</a><a href="/careers">Engineering careers</a>',
    })
    routes.set(root + 'careers', { body: '<h1>Open engineering roles</h1>' })
    const { pages } = await crawl('acme.dev')
    expect(pages.map((p) => p.kind)).toEqual(['Homepage', 'Careers'])
    expect(requests).not.toContain(root + 'customers/acme')
  })
  it('follows linked posts, ignores unrelated hosts and keeps only sourced text with its publication date', async () => {
    routes.set(root, {
      body: '<meta property="og:site_name" content="Acme"><nav><a href="/engineering">Engineering</a><a href="/jobs">Jobs</a></nav><h1>Product engineering tools</h1><a href="https://acme.dev.outside.com/blog">Blog</a>',
    })
    routes.set(root + 'engineering', {
      body: '<h1>Engineering news</h1><a href="/engineering/changes#details">Migration</a>',
    })
    routes.set(root + 'engineering/changes', {
      body: '<title>Platform plans</title><meta property="article:published_time" content="2025-03-27T23:59:00-04:00"><article><p>We will move <strong>40 services</strong> to Kubernetes in Q1.</p><p hidden>Hidden hiring plans</p></article><aside>Related posts</aside><script>remove this</script>',
    })
    routes.set(root + 'jobs', {
      body: '<p>We are seeking a new platform lead.</p><time datetime="2025-11-01">Deadline</time>',
    })
    const snapshot = await crawl('www.acme.dev/ignored')
    expect(snapshot.name).toBe('Acme')
    expect(snapshot.domain).toBe('acme.dev')
    expect(snapshot.pages).toHaveLength(4)
    expect(snapshot.pages.find((p) => p.title === 'Platform plans')).toMatchObject({
      url: root + 'engineering/changes',
      kind: 'Engineering blog',
      status: 'ok',
      publishedAt: '2025-03-27',
      passages: ['We will move 40 services to Kubernetes in Q1.'],
    })
    expect(snapshot.pages.find((p) => p.kind === 'Careers')?.publishedAt).toBeNull()
    expect(requests).toHaveLength(5)
  })

  it.each([
    [
      '<script type="application/ld+json">{"@type":"JobPosting","datePosted":"2024-04-17"}</script>',
      '2024-04-17',
    ],
    [
      '<script type="application/ld+json">{"@type":"NewsArticle","datePublished":"2024-04-17","url":"/news/elsewhere"}</script>',
      null,
    ],
    ['<div hidden><time itemprop="datePublished" datetime="2025-06-10"></time></div>', null],
    ['<meta itemprop="datePublished" content="2025-02-30">', null],
    ['<meta itemprop="datePublished" content="2999-01-01">', null],
    ['<time class="published" datetime="2023-02-01"></time>', '2023-02-01'],
    ['<meta itemprop="dateModified" content="2024-05-12">', null],
    [
      '<meta itemprop="datePublished" content="2024-01-01"><meta itemprop="datePublished" content="2024-02-01">',
      null,
    ],
    [
      '<article><time class="published" datetime="2024-01-01"></time></article><article>Other news</article>',
      null,
    ],
  ])('preserves only defensible dates for %s', async (html, expected) => {
    routes.set(root, { body: '<a href="/news">News</a>' })
    routes.set(root + 'news', { body: html + '<p>Our team is expanding.</p>' })
    expect((await crawl('acme.dev')).pages[1].publishedAt).toBe(expected)
  })

  it('honors robots and checks the policy again on a same-company redirect', async () => {
    routes.set(root + 'robots.txt', { body: 'User-agent: *\nDisallow: /careers' })
    routes.set(root, {
      body: '<h1>Engineering tools for teams</h1><a href="/careers">Careers</a><a href="/news">News</a>',
    })
    routes.set(root + 'news', { status: 302, headers: { location: 'https://news.acme.dev/launch' } })
    routes.set('https://news.acme.dev/robots.txt', {
      body: 'User-agent: OpenSalesResearcher\nDisallow: /launch',
    })
    const snapshot = await crawl('acme.dev')
    expect(requests).toEqual([
      root + 'robots.txt',
      root,
      root + 'news',
      'https://news.acme.dev/robots.txt',
    ])
    expect(snapshot.pages.map((p) => p.status)).toEqual(['ok', 'blocked', 'blocked'])
  })

  it('stops on an unavailable robots policy', async () => {
    routes.set(root + 'robots.txt', { status: 503 })
    const { pages } = await crawl('acme.dev')
    expect(pages[0]).toMatchObject({ status: 'failed', publishedAt: null, passages: [] })
    expect(requests).toEqual([root + 'robots.txt'])
  })

  it('stops requesting an origin after a rate limit, while preserving the successful pages', async () => {
    routes.set(root, {
      body: '<p>Our product homepage</p><a href="/careers">Careers</a><a href="/news">News</a>',
    })
    routes.set(root + 'news', { status: 429 })
    const { pages } = await crawl('acme.dev')
    expect(pages.map((p) => p.status)).toEqual(['ok', 'blocked', 'blocked'])
    expect(requests).toEqual([root + 'robots.txt', root, root + 'news'])
  })

  it('retains only complete sentences when narrowing a long paragraph', async () => {
    const denied =
      'We are looking for Kubernetes specialists for ' +
      'a'.repeat(500) +
      ' but never decided to migrate.'
    const update = 'Our other team is hiring developers.'
    routes.set(root, { body: '<main><p>' + denied + ' ' + update + '</p></main>' })
    expect((await crawl('acme.dev')).pages[0].passages).toEqual([update])
  })

  it.each([
    'https://acme.dev.other.com/jobs',
    'https://127.0.0.1',
    'http://acme.dev/',
    'https://acme.dev:8081/',
    'https://user@acme.dev/',
  ])('rejects redirect to %s', async (location) => {
    routes.set(root, { status: 301, headers: { location } })
    expect((await crawl('acme.dev')).pages[0].status).toBe('blocked')
    expect(requests).toEqual([root + 'robots.txt', root])
  })

  it('limits the number of pages, response bytes and excerpts without losing other results', async () => {
    routes.set(root, {
      body:
        '<p>Research on our product roadmap.</p>' +
        Array.from({ length: 30 }, (_, i) => '<a href="/blog/' + i + '">Blog</a>').join(''),
    })
    routes.set(root + 'blog/0', { body: 'x'.repeat(1_500_001) })
    routes.set(root + 'blog/1', {
      body: Array.from({ length: 30 }, (_, i) => '<p>Product announcement ' + i + '.</p>').join(''),
    })
    routes.set(root + 'blog/2', { body: '<script>document.body.innerHTML="hello"</script>' })
    const { pages } = await crawl('acme.dev')
    expect(pages).toHaveLength(6)
    expect(pages[1].error).toContain('size limit')
    expect(pages[2].passages).toHaveLength(16)
    expect(pages[3]).toMatchObject({ status: 'failed', passages: [] })
    expect(pages[4]).toMatchObject({ status: 'failed', error: 'HTTP 404' })
  })
})
