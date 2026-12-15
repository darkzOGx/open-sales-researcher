import type { Account } from './core.js'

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
