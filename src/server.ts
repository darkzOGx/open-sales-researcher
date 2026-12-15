import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import type { Store } from './store.js'
import { saveReview, snapshots, workspace } from './workspace.js'
import { runCheck } from './research/check.js'
import { assist } from './research/model.js'
import { parseDomains, csv } from './import.js'
import { resultList } from './core.js'

const short = z.string().trim().min(1).max(80)
const profileSchema = z
  .object({
    id: z.string().max(80).optional(),
    name: short,
    offer: z.string().trim().min(3).max(800),
    buyer: short,
    signals: z.array(short).min(1).max(20),
    exclusions: z.array(short).max(20),
  })
  .strict()
const reviewSchema = z
  .object({
    note: z.string().trim().max(3000),
    saved: z.boolean(),
    override: z.enum(['Pursue', 'Watch', 'Skip', 'Verify']).nullable(),
    watch: z.string().trim().max(80),
    seen: z.string().max(50),
  })
  .partial()
  .strict()

class InputError extends Error {}
async function json(req: IncomingMessage) {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > 1024 * 1024) throw new InputError('File is too large.')
    chunks.push(chunk)
  }
  try {
    return z.record(z.string(), z.unknown()).parse(JSON.parse(Buffer.concat(chunks).toString()))
  } catch {
    throw new InputError('Expected a JSON object.')
  }
}
const mime: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.webp': 'image/webp',
}
async function assets(res: ServerResponse, pathname: string) {
  const resource = pathname === '/' ? 'index.html' : pathname.slice(1)
  if (!/^(?:assets\/)?[a-zA-Z0-9_][a-zA-Z0-9_.-]*$/.test(resource) || !mime[path.extname(resource)]) {
    res.writeHead(404).end()
    return
  }
  try {
    const data = await readFile(path.join(import.meta.dirname, 'web', resource))
    res.writeHead(200, { 'Content-Type': mime[path.extname(resource)] }).end(data)
  } catch {
    res.writeHead(404).end('Missing web assets. Run npm run build first.')
  }
}

export async function serve(store: Store, port: number, dev = false, check = runCheck) {
  const vite = dev
    ? await (await import('vite')).createServer({ server: { middlewareMode: true, hmr: false } })
    : null
  const active = new Set<string>()
  let paused = false
  const tasks = new Set<Promise<void>>()
  function pump() {
    if (paused) return
    for (const domain of store.pending()) {
      if (active.size >= 3) break
      if (active.has(domain)) continue
      active.add(domain)
      const task = check(store, domain)
        .catch((error) => {
          paused = true
          console.error('Paused queue after a local error:', error.message)
        })
        .finally(() => {
          active.delete(domain)
          tasks.delete(task)
          pump()
        })
      tasks.add(task)
    }
  }
  const server = createServer(async (req, res) => {
    const host = req.headers.host
    const address = server.address()
    if (
      !address ||
      typeof address === 'string' ||
      (host !== '127.0.0.1:' + address.port && host !== 'localhost:' + address.port)
    ) {
      res.writeHead(403).end()
      return
    }
    const url = URL.parse(req.url || '/', 'http://' + host)
    if (!url || url.host !== host || url.protocol !== 'http:') {
      res.writeHead(400).end()
      return
    }
    const q = url.searchParams
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('X-Frame-Options', 'DENY')
    if (!dev)
      res.setHeader(
        'Content-Security-Policy',
        "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
      )
    if (!url.pathname.startsWith('/api/')) {
      if (vite) return vite.middlewares(req, res)
      return assets(res, url.pathname)
    }
    const send = (value: unknown, status = 200) =>
      res
        .writeHead(status, {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
        })
        .end(JSON.stringify(value))
    try {
      if (req.headers.origin && req.headers.origin !== 'http://' + host)
        return send({ error: 'Invalid request origin' }, 403)
      const demo = q.get('demo') === '1'
      const prior = demo && q.get('prior') === '1'
      const profileId = q.get('profile') || undefined
      const path = url.pathname.slice(5)
      if (req.method === 'GET') {
        if (path === 'progress') return send({ pending: store.pending().length, paused })
        const data = workspace(store, profileId, demo, prior)
        if (path === 'workspace') {
          data.canAssist = !!process.env.OPENAI_API_KEY?.trim()
          // History only displays the matched excerpt. Keep complete snapshots on disk.
          for (const a of data.accounts)
            for (const h of a.history)
              if (h.source) h.source = { ...h.source, passages: h.quote ? [h.quote] : [] }
          return send(data)
        }
        if (path === 'export') {
          const scope = q.get('scope')
          const rows = data.accounts.filter((a) =>
            scope === 'shortlist' ? a.review.saved : scope === 'changes' ? a.change : true,
          )
          const filter = z
            .enum(['All', 'Pursue', 'Watch', 'Verify', 'Skip'])
            .parse(q.get('filter') || 'All')
          const chosen = resultList(rows, filter, q.get('search') || '', q.get('sort') || 'Priority')
          res
            .writeHead(200, {
              'Content-Type': 'text/csv; charset=utf-8',
              'Content-Disposition':
                'attachment; filename="' + (demo ? 'sample-' : '') + 'accounts.csv"',
              'Cache-Control': 'no-store',
            })
            .end('\uFEFF' + csv(chosen))
          return
        }
        return send({ error: 'Not found' }, 404)
      }
      if (req.method !== 'POST' || req.headers['content-type']?.split(';')[0] !== 'application/json')
        return send({ error: 'Expected a JSON POST' }, 400)
      const body = await json(req)
      if (path === 'import') {
        const text = z.string().max(512000).parse(body.text)
        let summary
        try {
          summary = parseDomains(text, store.domains())
        } catch (error) {
          throw new InputError((error as Error).message)
        }
        if (body.confirm === true && summary.added.length) {
          if (summary.added.length > 100 || store.domains().length + summary.added.length > 300)
            throw new InputError('Import up to 100 accounts at once and 300 in a local workspace.')
          store.enqueue(summary.added)
          pump()
        }
        return send(summary)
      }
      if (path === 'profile') {
        const p = profileSchema.parse(body)
        if (p.id && !store.profiles().some((item) => item.id === p.id))
          throw new InputError('Unknown profile.')
        if (
          store
            .profiles()
            .some((item) => item.name.toLowerCase() === p.name.toLowerCase() && item.id !== p.id)
        )
          throw new InputError('Choose a different profile name.')
        const profile = { ...p, id: p.id || randomUUID() }
        store.saveProfile(profile)
        return send(profile)
      }
      if (prior) throw new InputError('Return to the latest review to make changes.')
      if (path === 'weekly' && !demo) {
        if (!store.domains().length) throw new InputError('Import a website first.')
        store.weekly(z.boolean().parse(body.enabled))
        return send({ nextRefresh: store.nextRefresh() })
      }
      if (path === 'refresh' && !demo) {
        const domains = store.domains()
        const selected = body.domain ? [z.string().min(1).max(253).parse(body.domain)] : domains
        if (!selected.every((domain) => domains.includes(domain)))
          throw new InputError('Unknown account.')
        store.enqueue(selected)
        pump()
        return send({ pending: store.pending().length })
      }
      const domain = z.string().min(1).max(253).parse(body.domain)
      const data = workspace(store, profileId, demo)
      const item = data.accounts.find((row) => row.domain === domain)
      if (!item || profileId !== data.profile.id) throw new InputError('Unknown account or profile.')
      if (path === 'review') {
        const patch = reviewSchema.parse(body.patch)
        saveReview(store, domain, data.profile, demo, patch)
        return send({ ok: true })
      }
      if (path === 'remove' && !demo) {
        if (item.pending)
          throw new InputError('Wait for research to finish before removing the account.')
        store.remove(domain)
        return send({ ok: true })
      }
      if (path === 'assist' && body.confirm === true && item.decision.draft) {
        try {
          return send(await assist(snapshots(store, domain, demo)[0], data.profile, item.decision))
        } catch (error) {
          throw new InputError((error as Error).message)
        }
      }
      return send({ error: 'Unknown action' }, 404)
    } catch (error) {
      if (error instanceof z.ZodError)
        return send({ error: 'Check the required fields and their length.' }, 400)
      if (error instanceof InputError) return send({ error: error.message }, 400)
      console.error('Local workspace error', error)
      return send({ error: 'Could not complete this action. Check the local server.' }, 500)
    }
  })
  try {
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject)
      server.listen(port, '127.0.0.1', resolve)
    })
  } catch (error) {
    await vite?.close()
    throw error
  }
  function tick() {
    if (paused) return
    try {
      if (store.queueIfDue()) pump()
    } catch {
      paused = true
      console.error('Weekly checks paused. Check local database access and restart.')
    }
  }
  const timer = setInterval(tick, 60_000)
  timer.unref()
  tick()
  pump()
  const address = server.address()
  return {
    url: 'http://127.0.0.1:' + (typeof address === 'object' ? address?.port : port),
    async close() {
      clearInterval(timer)
      paused = true
      await new Promise<void>((resolve) => server.close(() => resolve()))
      await Promise.all(tasks)
      await vite?.close()
    },
  }
}
