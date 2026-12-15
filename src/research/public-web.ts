import { lookup } from 'node:dns'
import type { IncomingMessage } from 'node:http'
import { get } from 'node:https'
import { isIP, type LookupFunction } from 'node:net'
import { setTimeout as wait } from 'node:timers/promises'
import ipaddr from 'ipaddr.js'
import robotsParser from 'robots-parser'

const agent = 'OpenSalesResearcher'
const reserved =
  /(?:^|\.)(?:localhost|local|localdomain|internal|intranet|lan|home|corp|onion|arpa|test|example|invalid|alt|example\.(?:com|net|org))$/
const label = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/

/** Imports identify accounts by domain. Never request a path or query supplied by the CSV. */
export function normalizeDomain(input: string): string {
  const value = input.trim()
  const url = URL.parse(/^https?:\/\//i.test(value) ? value : 'https://' + value)
  const domain = url?.hostname.replace(/^www\./, '').replace(/\.$/, '') ?? ''
  if (
    !url ||
    url.port ||
    url.username ||
    url.password ||
    /[\s\\]/.test(value) ||
    value.length > 2048 ||
    /^[/?#]/.test(value) ||
    domain.length > 253 ||
    !/\.(?:[a-z]{2,63}|xn--[a-z0-9-]+)$/.test(domain) ||
    !domain.split('.').every((part) => label.test(part)) ||
    reserved.test(domain)
  ) {
    throw new Error('Enter a public company domain or website URL.')
  }
  return domain
}

/** Enforce the same boundary on HTML links and every Location header, including robots. */
export function firstParty(domain: string, base: URL, target: string): URL | null {
  const next = URL.parse(target, base)
  if (
    !next ||
    next.protocol !== 'https:' ||
    next.port ||
    next.username ||
    next.password ||
    next.href.length > 2048 ||
    next.hostname.length > 253
  )
    return null
  const host = next.hostname.replace(/^(?:www|jobs|careers|blog|engineering|newsroom|news|press)\./, '')
  if (next.hostname !== domain && host !== domain) return null
  next.hash = ''
  return next
}

export class Blocked extends Error {}
export class Unavailable extends Error {}
class RateLimited extends Blocked {}

export function publicAddress(address: string): boolean {
  if (!isIP(address) || address.includes('%') || address === '168.63.129.16') return false
  const ip = ipaddr.parse(address)
  if (ip.range() !== 'unicast') return false
  return (
    ip.kind() === 'ipv4' ||
    (ip.match(ipaddr.IPv6.parseCIDR('2000::/3')) &&
      !ip.match(ipaddr.IPv6.parseCIDR('2001::/23')) &&
      !ip.match(ipaddr.IPv6.parseCIDR('3fff::/20')))
  )
}

// Supply the validated addresses directly to the socket. There is no second DNS lookup.
const publicLookup: LookupFunction = (host, options, done) => {
  lookup(host, { all: true, order: 'ipv4first' }, (error, answers) => {
    if (error) return done(error, [])
    if (!answers.length || !answers.every((a) => publicAddress(a.address))) {
      return done(new Blocked('The site does not resolve exclusively to public addresses.'), [])
    }
    if (options.all) done(null, answers)
    else done(null, answers[0].address, answers[0].family)
  })
}

async function request(url: URL, policy: boolean, deadline: AbortSignal) {
  const signal = AbortSignal.any([deadline, AbortSignal.timeout(6500)])
  const response = await new Promise<IncomingMessage>((resolve, reject) => {
    get(
      url,
      {
        signal,
        agent: false,
        lookup: publicLookup,
        rejectUnauthorized: true,
        headers: {
          'User-Agent': agent + '/2.0',
          'Accept-Encoding': 'identity',
          Accept: policy ? 'text/plain' : 'text/html,application/xhtml+xml',
        },
      },
      resolve,
    ).once('error', reject)
  })
  try {
    const { headers, statusCode: status } = response
    if ([301, 302, 303, 307, 308].includes(status ?? 0) && headers.location) {
      return { redirect: headers.location }
    }
    if (policy && (status === 404 || status === 410)) return { body: '' }
    if (status !== 200) {
      if (status === 429) throw new RateLimited('Site rate limit reached (HTTP 429).')
      const Failure = [401, 403, 451].includes(status ?? 0) ? Blocked : Unavailable
      throw new Failure((policy ? 'robots.txt returned HTTP ' : 'HTTP ') + status)
    }
    const type = headers['content-type']?.split(';')[0].trim().toLowerCase()
    if (headers['content-encoding'] && headers['content-encoding'] !== 'identity') {
      throw new Unavailable('Unsupported content encoding.')
    }
    if (!policy && type !== 'text/html' && type !== 'application/xhtml+xml') {
      throw new Unavailable('Expected an HTML page.')
    }
    const chunks: Buffer[] = []
    let size = 0
    for await (const chunk of response) {
      size += chunk.length
      if (size > (policy ? 512_000 : 1_500_000))
        throw new Unavailable('Response exceeds the size limit.')
      chunks.push(chunk)
    }
    const charset = /charset\s*=\s*["']?([\w-]+)/i.exec(headers['content-type'] ?? '')?.[1]
    let body: string
    try {
      body = new TextDecoder(policy ? 'utf-8' : charset, { fatal: true }).decode(Buffer.concat(chunks))
    } catch {
      throw new Unavailable('Could not decode the page text.')
    }
    if (policy && /^\s*</.test(body)) throw new Blocked('Could not read robots.txt rules.')
    return { body }
  } finally {
    response.destroy()
  }
}

/** One short-lived reader per account. No cookies, credentials or shared policies. */
export function siteReader(domain: string, deadline: AbortSignal) {
  const policies = new Map<string, Promise<ReturnType<typeof robotsParser>>>()
  const lastRequest = new Map<string, number>()
  const throttled = new Set<string>()
  let budget = 16

  async function read(start: URL, policy = false): Promise<{ url: URL; body: string }> {
    let url = start
    for (let hop = 0; hop <= 5; hop++) {
      deadline.throwIfAborted()
      if (throttled.has(url.origin)) throw new Blocked('Site rate limit reached.')
      if (!policy) {
        const robots = new URL('/robots.txt', url)
        if (!policies.has(url.origin)) {
          policies.set(
            url.origin,
            read(robots, true).then((result) => robotsParser(robots.href, result.body)),
          )
        }
        const rules = await policies.get(url.origin)!
        if (!rules.isAllowed(url.href, agent)) throw new Blocked('Blocked by robots.txt.')
        const delay = (rules.getCrawlDelay(agent) ?? 0) * 1000
        const pause = (lastRequest.get(url.origin) ?? 0) + delay - Date.now()
        if (pause > 20000) throw new Blocked('Crawl delay exceeds the time budget.')
        if (pause > 0) await wait(pause, undefined, { signal: deadline })
      }
      if (--budget < 0) throw new Unavailable('Request limit reached.')
      lastRequest.set(url.origin, Date.now())
      const result = await request(url, policy, deadline).catch((error) => {
        if (error instanceof RateLimited) throttled.add(url.origin)
        throw error
      })
      if (result.body !== undefined) return { url, body: result.body }
      const next = firstParty(domain, url, result.redirect)
      if (!next) throw new Blocked('Redirect outside the allowed company site.')
      url = next
    }
    throw new Unavailable('Too many redirects.')
  }

  return async (url: URL) => {
    if (normalizeDomain(domain) !== domain || !firstParty(domain, url, url.href)) {
      throw new Blocked('Address outside the allowed company site.')
    }
    return read(url)
  }
}
