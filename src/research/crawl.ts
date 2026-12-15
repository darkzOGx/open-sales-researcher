import { load, type CheerioAPI } from 'cheerio'
import type { Page, Snapshot } from '../core.js'
import { Blocked, firstParty, normalizeDomain, siteReader, Unavailable } from './public-web.js'

export { normalizeDomain }

const clean = (value = '') => value.replace(/\s+/g, ' ').trim()
const sections: [string, RegExp][] = [
  ['Engineering blog', /\b(engineering|tech blog)\b/i],
  ['Company news', /\b(newsroom|news|press|announcements?)\b/i],
  ['Careers', /\b(careers?|jobs?|openings|vacancies|join us|open roles)\b/i],
  ['Product updates', /\b(changelog|releases?|updates?|roadmap)\b/i],
  ['Blog', /\b(blog|posts?|stories|journal)\b/i],
  ['About', /\b(about|who we are)\b/i],
  ['Pricing', /\bpricing\b/i],
]

// The schema has a single publication date per page. Never choose a date from
// a list of cards, a modification time, a URL slug or the crawl timestamp.
function publicationDate($: CheerioAPI, url: URL): string | null {
  if ($('article').length > 1) return null
  const dates = new Set<string>()
  function record(value: unknown) {
    if (typeof value !== 'string') return
    const day = /^(\d{4}-\d{2}-\d{2})(?:T|\s|$)/.exec(value.trim())?.[1]
    if (!day || !Number.isFinite(Date.parse(value))) return
    if (new Date(day).toISOString().slice(0, 10) === day) dates.add(day)
  }
  $(
    'meta[property="article:published_time"], meta[name="datePublished"], [itemprop="datePublished"], [itemprop="datePosted"], time.published',
  ).each((_, node) => {
    const tag = $(node)
    record(tag.attr('datetime') ?? tag.attr('content') ?? tag.text())
  })
  $('script[type="application/ld+json"]').each((_, node) => {
    let data
    try {
      data = JSON.parse($(node).text())
    } catch {
      return
    }
    const entries = data?.['@graph'] ?? data
    for (const entry of Array.isArray(entries) ? entries : [entries]) {
      const type = entry?.['@type']
      if (typeof type !== 'string') continue
      if (typeof entry.url === 'string') {
        const source = URL.parse(entry.url, url)
        if (
          !source ||
          source.hostname !== url.hostname ||
          source.pathname.replace(/\/$/, '') !== url.pathname.replace(/\/$/, '')
        )
          continue
      }
      if (/^(?:BlogPosting|NewsArticle|TechArticle|Article|PressRelease)$/.test(type))
        record(entry.datePublished)
      if (type === 'JobPosting') record(entry.datePosted)
    }
  })
  const [date] = dates
  return dates.size === 1 && date <= new Date().toISOString().slice(0, 10) ? date : null
}

type Candidate = { url: URL; kind: string; priority: number; depth: number }

function discover($: CheerioAPI, domain: string, base: URL, depth: number): Candidate[] {
  const links: Candidate[] = []
  if (depth >= 2) return links
  const origin = URL.parse($('base[href]').first().attr('href') ?? '', base) ?? base
  $('a[href]')
    .slice(0, 500)
    .each((_, node) => {
      const anchor = $(node)
      if (/\bnofollow\b/i.test(anchor.attr('rel') ?? '')) return
      const href = anchor.attr('href')?.trim()
      if (!href || href.startsWith('#')) return
      const url = firstParty(domain, origin, href)
      if (!url || url.search || /\.(?:pdf|png|gif|jpe?g|svg|json|xml|zip)$/i.test(url.pathname)) return
      const subdomain = url.hostname === domain ? '' : url.hostname.split('.')[0]
      const scope = (subdomain + ' ' + url.pathname).replace(/[-_/]/g, ' ')
      const name = clean(anchor.text()).slice(0, 100)
      // A link about a customer's engineering team can live in a story library.
      // Prefer the owner's section over incidental words in the anchor.
      const pathMatch = sections.findIndex(([, pattern]) => pattern.test(scope))
      const section =
        pathMatch >= 0 ? pathMatch : sections.findIndex(([, pattern]) => pattern.test(name))
      if (
        section === -1 ||
        /\b(tags?|categories|authors?|login|signup|unsubscribe|customers?|clients?|partners?|testimonials?|case stud(?:y|ies))\b/i.test(
          scope,
        )
      )
        return
      // A dated post or vacancy is generally more useful than another index page.
      const detail = depth > 0 || url.pathname.split('/').filter(Boolean).length > 1
      links.push({
        url,
        kind: sections[section][0],
        priority: section - (detail ? 1 : 0),
        depth: depth + 1,
      })
    })
  return links
}

function extract(body: string, domain: string, url: URL, item: Candidate) {
  const $ = load(body)
  const title = clean($('title').first().text() || $('h1').first().text()).slice(0, 160)
  if (
    /^(just a moment|access denied|checking your browser|verify you are human|security check|captcha)\b/i.test(
      title,
    )
  ) {
    throw new Blocked('The site requires a browser check.')
  }
  const company = clean($('meta[property="og:site_name"]').first().attr('content'))
  const brand = title
    .split(/\s+[-–—|:]\s+/)
    .find((part) => part.toLowerCase().replace(/\W/g, '').includes(domain.split('.')[0]))
  const name = (company || brand || domain).slice(0, 80)
  $(
    'style,svg,noscript,template,form,iframe,[hidden],[aria-hidden="true"],[style*="display:none"],[style*="display: none"]',
  ).remove()
  const publishedAt = item.depth === 0 ? null : publicationDate($, url)
  $('script').remove()
  const links = discover($, domain, url, item.depth)
  $('nav,footer,aside,[role="navigation"],[role="dialog"]').remove()
  const main =
    $('article').length === 1 && publishedAt ? $('article') : $('main').length ? $('main') : $('body')
  const excerpts = new Set<string>()
  function add(text: string) {
    const passage = clean(text)
    // Never cut an excerpt mid-sentence. The omitted tail might negate the signal.
    const parts = passage.length <= 500 ? [passage] : passage.split(/(?<=[.!?])\s+/)
    for (const part of parts) {
      if (part.length >= 12 && part.length <= 500) excerpts.add(part)
      if (excerpts.size === 16) break
    }
  }
  main
    .find('h1,h2,h3,p,li,blockquote,td,div')
    .slice(0, 500)
    .each((_, node) => {
      const element = $(node)
      if (node.name === 'div' && element.children().length) return
      if (!element.find('p,li,h1,h2,h3').length) add(element.text())
      if (excerpts.size === 16) return false
    })
  if (!excerpts.size && !main.children().length) add(main.text())
  const passages = [...excerpts]
  const page: Page = {
    url: url.href,
    title: title || item.kind,
    kind: item.kind,
    publishedAt,
    passages,
    status: passages.length ? 'ok' : 'failed',
    ...(!passages.length && { error: 'No readable excerpts in the static HTML.' }),
  }
  return { name, page, links }
}

export async function crawl(input: string): Promise<Snapshot> {
  const domain = normalizeDomain(input)
  const deadline = AbortSignal.timeout(20_000)
  const read = siteReader(domain, deadline)
  const start = new URL('https://' + domain)
  const queue: Candidate[] = [{ url: start, kind: 'Homepage', priority: 0, depth: 0 }]
  const seen = new Set([start.href])
  const pages: Page[] = []
  let name = domain
  while (queue.length && pages.length < 6) {
    const item = queue.shift()!
    let url = item.url
    try {
      const response = await read(url)
      url = response.url
      seen.add(url.href)
      if (pages.some((page) => page.url === url.href)) continue
      const result = extract(response.body, domain, url, item)
      pages.push(result.page)
      if (!item.depth) name = result.name
      for (const candidate of result.links) {
        if (seen.has(candidate.url.href)) continue
        seen.add(candidate.url.href)
        queue.push(candidate)
      }
    } catch (error) {
      const blocked = error instanceof Blocked
      const message =
        blocked || error instanceof Unavailable
          ? error.message
          : error instanceof Error && /AbortError|TimeoutError/.test(error.name)
            ? 'Research timed out.'
            : 'Could not read the public website over HTTPS.'
      pages.push({
        url: url.href,
        kind: item.kind,
        title: item.kind,
        passages: [],
        publishedAt: null,
        status: blocked ? 'blocked' : 'failed',
        error: message,
      })
      if (deadline.aborted) break
    }
    // Visit different sections before spending the remaining budget on related posts.
    for (const candidate of queue) if (candidate.kind === item.kind) candidate.priority += 2
    queue.sort((a, b) => a.priority - b.priority)
  }
  return { name, domain, checkedAt: new Date().toISOString(), pages }
}
