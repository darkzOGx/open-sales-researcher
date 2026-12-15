import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { runCli } from '../src/cli.js'
import { emptyReview } from '../src/core.js'
import { crawl } from '../src/research/crawl.js'
import { Store } from '../src/store.js'
import { seed } from '../src/workspace.js'

// Keep real domain normalization, evidence rules, persistence and report generation.
vi.mock('../src/research/crawl.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/research/crawl.js')>()),
  crawl: vi.fn(),
}))

const read = (path: string) => readFileSync(path, 'utf8')

describe('research CLI', () => {
  let store: Store
  let dir: string
  const run = async (...args: string[]) => {
    const output = join(dir, 'run-' + readdirSync(dir).length)
    await runCli([...args, '--out', output], store)
    return join(output, readdirSync(output)[0])
  }
  beforeEach(() => {
    store = new Store(':memory:')
    seed(store)
    dir = mkdtempSync(join(tmpdir(), 'osr-cli-'))
    vi.spyOn(console, 'log').mockImplementation(() => {})
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.mocked(crawl).mockReset()
  })
  afterEach(() => {
    vi.restoreAllMocks()
    store.close()
    rmSync(dir, { recursive: true, force: true })
  })

  it('writes every demo account and limits the shortlist to Pursue or saved decisions', async () => {
    store.saveReview('cloud', 'relay.example', { ...emptyReview(), saved: true })
    const out = await run('--demo', '--assistant', '--profile', 'cloud', '-v')
    const northstar = join(out, 'northstar.example')
    expect(read(join(northstar, 'dossier.md'))).toContain('Fictional account')
    expect(read(join(northstar, 'dossier.md'))).toContain('https://northstar.example/')
    expect(JSON.parse(read(join(northstar, 'data.json'))).decision.status).toBe('Pursue')
    expect(readdirSync(northstar)).toContain('analysis.json')
    expect(readdirSync(join(out, 'layers.example'))).toContain('analysis.json')
    expect(readdirSync(join(out, 'relay.example'))).not.toContain('analysis.json')
    const csv = read(join(out, 'shortlist.csv'))
    expect(csv).toContain('northstar.example')
    expect(csv).toContain('relay.example')
    expect(csv).not.toContain('pine.example')
    expect(crawl).not.toHaveBeenCalled()
    expect(store.domains()).toEqual([])
  })

  it('checks each normalized website once and continues the batch if a check fails', async () => {
    const input = join(dir, 'prospects.csv')
    writeFileSync(
      input,
      'Company,Website\nA,https://www.alpha.co/\nBad,localhost\nB,beta.co\nB2,beta.co\n',
    )
    vi.mocked(crawl).mockRejectedValueOnce(new Error('offline'))
    vi.mocked(crawl).mockResolvedValueOnce({
      domain: 'beta.co',
      name: 'Beta',
      checkedAt: new Date().toISOString(),
      pages: [
        {
          url: 'https://beta.co/',
          status: 'ok',
          kind: 'Homepage',
          title: 'Beta',
          publishedAt: null,
          passages: ['We build software.'],
        },
      ],
    })
    const out = await run('alpha.co', '--input', input)
    expect(vi.mocked(crawl).mock.calls).toEqual([['alpha.co'], ['beta.co']])
    expect(store.pending()).toEqual([])
    expect(read(join(out, 'alpha.co', 'dossier.md'))).toContain('Check failed')
    expect(read(join(out, 'beta.co', 'dossier.md'))).toContain('We build software.')
    expect(console.warn).toHaveBeenCalledWith(expect.any(String), 'localhost')
  })

  it('binds offline edits to the original stored check even after another refresh', async () => {
    const domain = 'alpha.co'
    const checkedAt = new Date(Date.now() - 60_000).toISOString()
    const snapshot = {
      domain,
      name: 'Alpha',
      checkedAt,
      pages: [
        {
          url: 'https://alpha.co/news',
          title: 'Plans',
          kind: 'News',
          status: 'ok' as const,
          publishedAt: checkedAt.slice(0, 10),
          passages: ['We are moving our services to Kubernetes in February.'],
        },
      ],
    }
    vi.mocked(crawl).mockResolvedValueOnce(snapshot)
    const first = await run(domain, '--assistant')
    const file = join(first, domain, 'analysis.json')
    const response = JSON.parse(read(file))
    response.question = 'How are you sequencing these moves?'
    response.draft = 'I saw your migration plans. ' + response.question
    writeFileSync(file, JSON.stringify(response))
    store.enqueue([domain])
    store.finish({ ...snapshot, checkedAt: new Date().toISOString(), pages: [] })
    const revised = await run('--analysis', file)
    expect(read(join(revised, domain, 'dossier.md'))).toContain(response.question)
    expect(read(join(revised, 'shortlist.csv'))).toContain(response.draft)
    expect(JSON.parse(read(join(revised, domain, 'data.json'))).checkedAt).toBe(checkedAt)
    await expect(run('other.co', '--analysis', file)).rejects.toThrow(/does not match/)
    await expect(run('--profile', 'payroll', '--analysis', file)).rejects.toThrow(/does not match/)
    writeFileSync(file, JSON.stringify({ ...response, quote: 'A different claim.' }))
    await expect(run('-a', file)).rejects.toThrow(/does not match/)
    expect(crawl).toHaveBeenCalledTimes(1)
  })

  it('never crawls while selecting demo accounts, listing profiles or rejecting an unknown offer', async () => {
    await runCli(['--profiles'], store)
    expect(console.log).toHaveBeenCalledWith(expect.stringContaining('payroll'))
    const out = await run('--demo', 'fieldwork.example', '--profile', 'payroll')
    expect(readdirSync(out).sort()).toEqual(['fieldwork.example', 'shortlist.csv'])
    expect(read(join(out, 'shortlist.csv'))).toContain('fieldwork.example')
    await expect(run('alpha.co', '--profile', 'missing')).rejects.toThrow(/profile/)
    await expect(run('--demo', 'alpha.co')).rejects.toThrow(/Unknown account/)
    expect(crawl).not.toHaveBeenCalled()
  })

  it('accepts comma and newline separated demo accounts through the interactive entry point', () => {
    const result = spawnSync(
      process.execPath,
      ['--import', 'tsx', 'src/index.ts', '-i', '--demo', '--out', dir],
      {
        env: { ...process.env, OSR_DB: ':memory:' },
        input: 'northstar.example, layers.example\nrelay.example\n\n',
        encoding: 'utf8',
        timeout: 5000,
      },
    )
    expect(result.status, result.stderr).toBe(0)
    const runDir = join(dir, readdirSync(dir)[0])
    expect(readdirSync(runDir).sort()).toEqual([
      'layers.example',
      'northstar.example',
      'relay.example',
      'shortlist.csv',
    ])
  })
})
