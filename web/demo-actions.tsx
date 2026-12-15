import { useState } from 'react'
import {
  ArrowUpRight,
  ChevronRight,
  Compass,
  Download,
  FileSearch,
  History,
  RotateCcw,
  Users,
} from 'lucide-react'
import type { Account } from '../src/core.js'
import { csv } from '../src/csv.js'
import { Dialog } from './ui.js'

export const guide = 'https://github.com/darkzOGx/open-sales-researcher#quick-start'

const stops = [
  {
    domain: 'northstar.example',
    profile: 'cloud',
    tab: 'History',
    icon: History,
    title: 'See why Northstar moved up',
    text: 'Compare two checks to find the announcement that triggered a watch.',
  },
  {
    domain: 'pine.example',
    profile: 'cloud',
    tab: 'Sources',
    icon: FileSearch,
    title: 'Check a hiring signal',
    text: 'Pine is hiring a platform engineer. Can you tell when the job was posted?',
  },
  {
    domain: 'fieldwork.example',
    profile: 'payroll',
    tab: 'Brief',
    icon: Users,
    title: 'Switch to a payroll offer',
    text: 'Review Fieldwork’s expansion, then try drafting a question for the Head of People.',
  },
] as const
export type Stop = (typeof stops)[number]

function download(rows: Account[]) {
  const link = document.createElement('a')
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv(rows)], { type: 'text/csv;charset=utf-8' }))
  link.href = url
  link.download = 'sample-accounts.csv'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default function DemoActions({
  rows,
  visit,
  reset,
  prior,
  latest,
}: {
  rows: Account[]
  visit: (stop: Stop) => void
  reset: () => void
  prior: boolean
  latest: () => void
}) {
  const [dialog, open] = useState<'tour' | 'reset' | null>(null)
  const close = () => open(null)
  return (
    <>
      {prior ? (
        <button className="btn primary" onClick={latest}>
          Return to latest <ChevronRight />
        </button>
      ) : (
        <button className="btn primary" onClick={() => open('tour')}>
          <Compass /> Take a tour
        </button>
      )}
      {!!rows.length && (
        <button className="btn secondary" onClick={() => download(rows)}>
          <Download /> Export CSV
        </button>
      )}
      <button
        className="btn secondary demo-reset"
        aria-label="Reset demo"
        title="Reset demo"
        onClick={() => open('reset')}
      >
        <RotateCcw />
        <span>Reset demo</span>
      </button>
      {dialog === 'tour' && (
        <Dialog title="Explore the demo" close={close}>
          <p className="hint">
            Try a sales decision with 12 fictional companies. Your edits stay in this tab. You can reset
            the demo at any time.
          </p>
          <div className="tour-stops">
            {stops.map((stop) => (
              <button
                key={stop.domain}
                onClick={() => {
                  close()
                  visit(stop)
                }}
              >
                <stop.icon />
                <span className="grow">
                  <b>{stop.title}</b>
                  <small>{stop.text}</small>
                </span>
                <ChevronRight />
              </button>
            ))}
          </div>
          <a className="text-btn" href={guide} target="_blank" rel="noreferrer">
            Research your own accounts locally <ArrowUpRight />
          </a>
        </Dialog>
      )}
      {dialog === 'reset' && (
        <Dialog title="Reset this demo?" close={close}>
          <p className="hint">
            Restore the sample profiles and clear your notes, watches and shortlist changes in this tab.
          </p>
          <footer>
            <button className="btn" onClick={close}>
              Cancel
            </button>
            <button
              className="btn danger"
              onClick={() => {
                close()
                reset()
              }}
            >
              Reset demo
            </button>
          </footer>
        </Dialog>
      )}
    </>
  )
}
