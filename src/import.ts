import { parse } from 'csv-parse/sync'
import type { Account, ImportResult } from './core.js'
import { normalizeDomain } from './research/crawl.js'

export function parseDomains(text: string, existing: string[] = []): ImportResult {
  if (Buffer.byteLength(text) > 512_000) throw new Error('Import up to 500 KB at a time.')
  let rows: string[][]
  try {
    rows = parse(text, {
      trim: true,
      bom: true,
      skip_empty_lines: true,
      relax_column_count: true,
      max_record_size: 4096,
    })
  } catch {
    throw new Error('Check the CSV formatting. Use a domain or website column.')
  }
  const column =
    rows[0]?.findIndex((value) =>
      /^(?:company[ _-]?)?(?:domain|url|website|web ?site url|domain name)$/i.test(value.trim()),
    ) ?? -1
  // Allow pasted comma-separated lists. Never guess which column contains the target in a tagged CSV.
  if (column < 0 && rows.length > 1 && rows[0].length > 1 && rows[0].every((v) => !v.includes('.')))
    throw new Error('Label your company website column “domain” or “website”.')
  const cells = column >= 0 ? rows.slice(1).map((row) => row[column] ?? '') : rows.flat()
  if (cells.length > 1000) throw new Error('Import up to 1,000 rows at a time.')
  const seen = new Set(existing)
  const result: ImportResult = { added: [], duplicates: [], invalid: [] }
  for (const value of cells) {
    let domain: string
    try {
      domain = normalizeDomain(value)
    } catch {
      result.invalid.push(value.slice(0, 180) || '(blank)')
      continue
    }
    if (seen.has(domain)) result.duplicates.push(domain)
    else {
      seen.add(domain)
      result.added.push(domain)
    }
  }
  return result
}

function cell(value: string) {
  const clean = /^[\s\uFEFF]*[+=@\-\t\r]/.test(value) ? "'" + value : value
  return '"' + clean.replaceAll('"', '""') + '"'
}
export function csv(accounts: Account[]) {
  const header = [
    'Company',
    'Domain',
    'Decision',
    'Reason',
    'Source URL',
    'Published',
    'Quote',
    'Unknowns',
    'Next question',
    'Draft',
    'Seller notes',
    'Watch for',
    'Checked',
  ]
  const records = accounts.map(({ name, domain, decision: d, evidence, review, checkedAt }) => {
    const source = d.source === null ? undefined : evidence[d.source]
    return [
      name,
      domain,
      d.status,
      d.reason,
      source?.url || '',
      source?.publishedAt || '',
      d.quote,
      d.uncertainty,
      d.question,
      d.draft,
      review.note,
      review.watch,
      checkedAt,
    ]
  })
  return [header, ...records].map((row) => row.map(cell).join(',')).join('\r\n') + '\r\n'
}
