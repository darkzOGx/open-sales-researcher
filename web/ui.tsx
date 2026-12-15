import { useEffect, useRef, type ReactNode } from 'react'
import { ArrowUpRight, Eye, Ban, SearchCheck, Check, ChevronDown, X } from 'lucide-react'
import type { Account, Status } from '../src/core.js'

export const hosted = import.meta.env.MODE === 'demo'
export type Modal = 'import' | 'new' | 'edit' | 'draft' | 'watch' | 'remove' | 'refresh' | 'help' | null
export type View = 'accounts' | 'shortlist' | 'changes'
export const statuses: Status[] = ['Pursue', 'Watch', 'Verify', 'Skip']
const sign = { Pursue: ArrowUpRight, Watch: Eye, Verify: SearchCheck, Skip: Ban }

export const date = (input: string | null, year = false) =>
  input
    ? new Date(input).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: year ? 'numeric' : undefined,
        timeZone: hosted || input.length === 10 ? 'UTC' : undefined,
      })
    : 'Undated'

export async function request<T>(path: string, params: string, body?: unknown): Promise<T> {
  if (hosted) return (await import('./demo.js')).demoRequest(path, params, body) as T
  const response = await fetch(
    '/api/' + path + '?' + params,
    body === undefined
      ? {}
      : {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        },
  )
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || 'Could not complete the request.')
  return data as T
}
export const message = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong.')

export function Dialog({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby="dialog-title"
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="dialog-content">
        <div className="dialog-title">
          <h2 id="dialog-title">{title}</h2>
          <button className="icon bare" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

export function StatusPill({ status, arrow }: { status: Status; arrow?: boolean }) {
  const Icon = sign[status]
  return (
    <span className={'pill ' + status}>
      <Icon />
      {status}
      {arrow && <ChevronDown />}
    </span>
  )
}

export function Popup({
  label,
  button,
  children,
  className = '',
  left = false,
  disabled = false,
}: {
  label: string
  button: ReactNode
  children: ReactNode
  className?: string
  left?: boolean
  disabled?: boolean
}) {
  const ref = useRef<HTMLDetailsElement>(null)
  return (
    <details
      className={'popup ' + className}
      ref={ref}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && ref.current) {
          ref.current.open = false
          ref.current.querySelector('summary')?.focus()
        }
      }}
    >
      <summary
        title={label}
        aria-label={label}
        aria-disabled={disabled}
        onClick={(e) => {
          if (disabled) e.preventDefault()
        }}
      >
        {button}
      </summary>
      <div
        className={'menu' + (left ? ' left' : '')}
        onClick={(e) => {
          if ((e.target as HTMLElement).closest('button') && ref.current) ref.current.open = false
        }}
      >
        {children}
      </div>
    </details>
  )
}

export function Option({
  selected,
  onClick,
  children,
}: {
  selected: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button aria-pressed={selected} onClick={onClick}>
      {children}
      {selected && <Check className="push" />}
    </button>
  )
}

const brands: Record<string, [string, string, ReactNode]> = {
  northstar: [
    '#32366e',
    '#fff',
    <path d="m20 3 2.8 11.8L34 8l-6.9 10.2L38 21l-11 2.3 5 9-9.9-6.4L19 37l-2.4-11.5L6 32l6.3-10L2 19.5l11.2-2.4L7 7l10 6.6Z" />,
  ],
  meridian: [
    '#ff653e',
    '#fff',
    <g transform="skewX(-18) translate(7 0)">
      <path d="M6 12h6v17H6zm10-5h6v22h-6zm10 8h6v14h-6z" />
    </g>,
  ],
  orbit: [
    '#1e2527',
    '#cafa6a',
    <g transform="rotate(-39 20 20)">
      <ellipse cx="20" cy="20" rx="17" ry="8" stroke="currentColor" fill="none" strokeWidth="3.5" />
      <circle cx="20" cy="20" r="5.5" />
    </g>,
  ],
  layers: [
    '#6e59d9',
    '#fff',
    <path d="m20 5 16 9-16 9-16-9Zm-16 15 3-1.8 13 7.3 13-7.3 3 1.8-16 9Zm0 6 3-1.8 13 7.3 13-7.3 3 1.8-16 9Z" />,
  ],
  fieldwork: [
    '#efeacc',
    '#286346',
    <path d="M7 17a11 11 0 0 1 11-11v12H7Zm14 1V6a12 12 0 0 1 12 12H21ZM7 21h11v13H7zm14 0h12a12 12 0 0 1-12 12Z" />,
  ],
  prism: ['#1a7cc9', '#e6fcff', <path fillRule="evenodd" d="M20 4 37 34H3Zm1 10L11 30h20Z" />],
  cove: ['#bee6ea', '#035960', <path d="M14 6h12v8h8v12h-8v8H14v-8H6V14h8Z" />],
  loomline: ['#f8c0d7', '#802448', <path d="M5 6h8v20h22v8H5Zm12 0h8v8h10v8H17Z" />],
  pine: ['#215844', '#fff5cf', <path d="M20 3 8 18h5L5 28h12v8h6v-8h12l-8-10h5Z" />],
  forma: ['#ffd06a', '#343230', <path d="M6 6h28v12H18v16H6Zm16 16h12v12H22Z" />],
  relay: [
    '#263f56',
    '#fff',
    <path d="M6 8h17c14 0 13 17 3 18l9 8H23l-9-14h8a3 3 0 0 0 0-6H6ZM6 18h6v16H6Z" />,
  ],
  summit: ['#ebdfd4', '#784e42', <path d="m4 30 9-20 4 9 5-11 14 22Z" />],
}

export function Logo({ account, small }: { account: Account; small?: boolean }) {
  const item = account.domain.endsWith('.example') ? brands[account.domain.split('.')[0]] : undefined
  const [background, color, shape] = item ?? ['#e3eee6', '#21654b', null]
  return (
    <span className={'logo' + (small ? ' small' : '')} style={{ background, color }} aria-hidden="true">
      {shape ? (
        <svg viewBox="0 0 40 40" fill="currentColor">
          {shape}
        </svg>
      ) : (
        account.name.slice(0, 1).toUpperCase()
      )}
    </span>
  )
}
