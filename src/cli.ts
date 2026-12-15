import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { createInterface } from 'node:readline'
import { stripVTControlCharacters } from 'node:util'
import { Command, CommanderError } from 'commander'
import { z } from 'zod'
import type { Account, Profile } from './core.js'
import { csv, parseDomains } from './import.js'
import { normalizeDomain } from './research/crawl.js'
import { handoff, parseAssistant } from './research/model.js'
import type { Store } from './store.js'
import { account as buildAccount, snapshots, workspace } from './workspace.js'
import { runCheck } from './research/check.js'

type Options = {
  out: string
  demo?: boolean
  profile?: string
  profiles?: boolean
  interactive?: boolean
  input?: string
  verbose?: boolean
  assistant?: boolean
  analysis?: string
}

function text(value: string) {
  return stripVTControlCharacters(value).replace(/\s+/g, ' ').trim()
}

// Keep external page text literal even when a report is opened in a Markdown viewer.
function prose(value: string) {
  return text(value).replace(/[\\`*_[\]<>|]/g, '\\$&')
}

function dossier(account: Account, seller: Profile, demo: boolean) {
  const { decision, evidence, name, domain, checkedAt, review, failed, previousGood } = account
  const page = decision.source === null ? null : evidence[decision.source]
  const paragraphs = [
    '# ' + prose(name),
    [demo ? 'Fictional account' : '', domain, prose(seller.name), 'Checked ' + checkedAt]
      .filter(Boolean)
      .join(' · '),
    failed &&
      '**Check failed.** ' +
        (previousGood ? 'Last usable evidence from ' + previousGood : 'No usable evidence.'),
    '## ' + decision.status + ' · ' + prose(decision.headline),
    account.change && '**' + prose(account.change) + '**',
    prose(decision.reason),
    page && decision.quote && '> ' + prose(decision.quote),
    page &&
      '[' +
        prose(page.kind) +
        '](<' +
        page.url +
        '>) · ' +
        (page.publishedAt || 'Publication date unknown'),
    decision.uncertainty && '**Still unknown**  \n' + prose(decision.uncertainty),
    review.note && '**Seller note**  \n' + prose(review.note),
    review.watch && '**Revisit when**  \n' + prose(review.watch),
    decision.question &&
      (decision.status === 'Pursue' ? '## Ask the ' + prose(seller.buyer) : '## Next step'),
    prose(decision.question),
    decision.status === 'Pursue' &&
      decision.draft &&
      '## Draft for review\n\n' + decision.draft.split('\n').map(prose).join('  \n'),
    ...evidence
      .filter((item) => item.status !== 'ok')
      .map((item) => '- ' + prose(item.kind) + ' · ' + prose(item.error || item.status)),
  ]
  return paragraphs.filter(Boolean).join('\n\n') + '\n'
}

async function promptDomains() {
  console.log('Enter domains separated by commas or new lines. Finish with an empty line.')
  const lines = createInterface({ input: process.stdin, output: process.stdout })
  const domains: string[] = []
  try {
    for await (const line of lines) {
      if (!line.trim()) break
      domains.push(
        ...line
          .trim()
          .split(/[,\s]+/)
          .filter(Boolean),
      )
    }
  } finally {
    lines.close()
  }
  return domains
}

async function collect(store: Store, args: string[], options: Options) {
  const { demo = false, profile, input, interactive, verbose } = options
  if (demo && input) throw new Error('Use optional demo domains instead of a CSV with --demo.')
  const requested = [...args, ...(interactive ? await promptDomains() : [])]
  const selected = new Set(
    requested.map((value) => (demo ? value.toLowerCase() : normalizeDomain(value))),
  )
  if (input) {
    const parsed = parseDomains(await readFile(input, 'utf8'))
    parsed.added.forEach((domain) => selected.add(domain))
    if (parsed.invalid.length)
      console.warn('Skipped invalid entries ·', parsed.invalid.map(text).join(', '))
    if (verbose && parsed.duplicates.length)
      console.log('Duplicates skipped ·', parsed.duplicates.length)
  }
  if (!demo) {
    if (!selected.size) throw new Error('Provide a company URL, --input <file>, -i or --demo.')
    store.enqueue([...selected])
    for (const domain of selected) {
      if (verbose) console.log('Checking ' + domain)
      await runCheck(store, domain)
    }
  }
  const view = workspace(store, profile, demo)
  const accounts = view.accounts.filter((a) => !selected.size || selected.has(a.domain))
  if (selected.size && accounts.length !== selected.size)
    throw new Error('Unknown account in this workspace.')
  return { accounts, seller: view.profile, demo }
}

// Read only the snapshot coordinates from the adjacent report. The local store supplies the evidence.
async function resume(store: Store, file: string, args: string[], options: Options) {
  if (args.length > 1 || options.input || options.interactive || options.assistant) {
    throw new Error('Use --analysis for a single saved account without importing or collecting data.')
  }
  const report = join(dirname(file), 'data.json')
  const saved = z
    .object({
      demo: z.boolean(),
      profile: z.object({ id: z.string() }),
      domain: z.string(),
      checkedAt: z.string(),
    })
    .parse(JSON.parse(await readFile(report, 'utf8')))
  const { domain, demo, profile, checkedAt } = saved
  const requested = args[0] && (demo ? args[0].toLowerCase() : normalizeDomain(args[0]))
  if (
    (requested && requested !== domain) ||
    (options.demo && !demo) ||
    (options.profile && options.profile !== profile.id)
  ) {
    throw new Error('Account or seller profile does not match the original report.')
  }
  const seller = store.profiles().find((item) => item.id === profile.id)
  const checks = snapshots(store, domain, demo)
  const original = checks.findIndex((s) => s.checkedAt === checkedAt)
  if (!seller || original < 0)
    throw new Error('The original account check or seller profile is unavailable.')
  if (original > 0)
    console.warn('Newer checks exist. This report uses the evidence from ' + checkedAt + '.')
  const account = buildAccount(
    checks.slice(original),
    seller,
    store.getReview(profile.id, domain),
    checkedAt,
  )
  if (!account.decision.draft) throw new Error('This account no longer qualifies for a draft.')
  const response: unknown = JSON.parse(await readFile(file, 'utf8'))
  const copy = parseAssistant(response, checks[original], seller, account.decision)
  return { accounts: [{ ...account, decision: { ...account.decision, ...copy } }], seller, demo }
}

export async function runCli(argv: string[], store: Store): Promise<void> {
  const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))
  const program = new Command()
    .name('open-sales-researcher')
    .version(pkg.version)
    .exitOverride()
    .configureOutput({ writeErr: () => undefined }) // The entry point prints errors once.
    .description('Review public company evidence for a seller profile.')
    .argument('[urls...]', 'Company domains or URLs to check')
    .option('-i, --interactive', 'Enter a list of domains')
    .option('-v, --verbose', 'Print progress and source coverage')
    .option('--input <file>', 'Import company domains from a CSV file')
    .option('--demo', 'Use fictional accounts offline, optionally limited to named demo domains')
    .option('--profiles', 'List seller profiles and exit')
    .option('--profile <id>', 'Choose a seller profile')
    .option('--out <dir>', 'Parent directory for dated reports', 'output')
    .option('--assistant', 'Write editable analysis.json templates for eligible Pursue accounts')
    .option(
      '-a, --analysis <file>',
      'Apply an edited analysis.json beside the original data.json offline',
    )
    .addHelpText('after', '\nRun open-sales-researcher serve to open the local web workspace.')
  try {
    program.parse(argv, { from: 'user' })
  } catch (error) {
    if (error instanceof CommanderError && error.exitCode === 0) return
    throw error
  }
  const options = program.opts<Options>()
  const profiles = store.profiles()
  if (options.profiles) {
    for (const p of profiles) console.log(p.id + ' · ' + text(p.name))
    return
  }
  if (options.profile && !profiles.some((p) => p.id === options.profile)) {
    throw new Error('Unknown seller profile. Run --profiles to see available IDs.')
  }
  const { accounts, seller, demo } =
    options.analysis !== undefined
      ? await resume(store, options.analysis, program.args, options)
      : await collect(store, program.args, options)
  await mkdir(options.out, { recursive: true })
  const run = await mkdtemp(join(options.out, new Date().toISOString().replace(/[:.]/g, '-') + '-'))
  for (const account of accounts) {
    const { domain, decision, evidence } = account
    // Even with a suffix, device names such as con.co cannot be directories on Windows.
    const reserved = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])\./i.test(domain)
    const dir = join(run, reserved ? '_' + domain : domain)
    await mkdir(dir)
    const report = { demo, profile: seller, ...account }
    await writeFile(join(dir, 'data.json'), JSON.stringify(report, null, 2) + '\n')
    await writeFile(join(dir, 'dossier.md'), dossier(account, seller, demo))
    console.log(domain + ' · ' + decision.status + ' · ' + text(decision.headline))
    if (options.verbose)
      console.log('  ' + evidence.map((p) => text(p.kind) + ' ' + p.status).join(' · '))
    if (options.assistant && decision.status === 'Pursue') {
      const source = snapshots(store, domain, demo).find((s) => s.checkedAt === account.checkedAt)
      if (!source || account.failed || !decision.draft) {
        console.warn('  No current qualifying evidence for an assistant draft.')
        continue
      }
      const template = handoff(source, seller, decision)
      const file = join(dir, 'analysis.json')
      await writeFile(file, JSON.stringify(template, null, 2) + '\n')
      console.log('  Edit only question and draft, then run --analysis "' + file + '"')
    }
  }
  const shortlist = accounts.filter((a) => a.decision.status === 'Pursue' || a.review.saved)
  await writeFile(join(run, 'shortlist.csv'), csv(shortlist))
  console.log('Reports saved in ' + run)
}
