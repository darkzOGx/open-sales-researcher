import { emptyReview, type Profile, type Review } from '../src/core.js'
import { examplesByDomain } from '../src/demo.js'
import { saveReview, seed, workspace, type WorkspaceStore } from '../src/workspace.js'

// Keep the public demo entirely in this tab. Only edits are saved, never the source material.
const key = 'open-sales-researcher:demo:v1'
type Edits = { profiles: Profile[]; reviews: Record<string, Review> }

function start(): Edits {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) || 'null')
    if (Array.isArray(saved?.profiles) && saved.reviews) return saved
  } catch {
    // Storage can be disabled. The in-memory workspace still works.
  }
  return { profiles: [], reviews: {} }
}

let edits = start()
const store: WorkspaceStore = {
  profiles: () => edits.profiles,
  saveProfile(profile) {
    const i = edits.profiles.findIndex((p) => p.id === profile.id)
    if (i < 0) edits.profiles.push(profile)
    else edits.profiles[i] = profile
  },
  getReview: (id, domain) => edits.reviews[id + ':' + domain] ?? emptyReview(),
  saveReview(id, domain, review) {
    edits.reviews[id + ':' + domain] = review
  },
  pending: () => [],
  domains: () => [],
  snapshots: () => [],
  nextRefresh: () => null,
}
seed(store)

function persist() {
  try {
    sessionStorage.setItem(key, JSON.stringify(edits))
  } catch {
    // Keep edits available until the page is closed or reloaded.
  }
}

export function demoRequest(path: string, params: string, body?: unknown) {
  const query = new URLSearchParams(params)
  const prior = query.get('prior') === '1'
  const id = query.get('profile') || 'cloud'
  if (path === 'workspace') return workspace(store, id, true, prior)
  if (path === 'reset') {
    edits = { profiles: [], reviews: {} }
    seed(store)
    persist()
    return
  }
  if (path === 'profile') {
    const input = body as Profile
    if (!input.name || !input.buyer || input.offer.length < 3)
      throw new Error('Enter a profile name, buyer and offer.')
    if (
      edits.profiles.some((p) => p.id !== input.id && p.name.toLowerCase() === input.name.toLowerCase())
    )
      throw new Error('Choose a different profile name.')
    const profile = { ...input, id: input.id || crypto.randomUUID() }
    store.saveProfile(profile)
    persist()
    return profile
  }
  if (path === 'review' && !prior) {
    const { domain, patch } = body as { domain: string; patch: Partial<Review> }
    const seller = edits.profiles.find((p) => p.id === id)
    if (!seller || !examplesByDomain.has(domain)) throw new Error('Unknown demo account or profile.')
    saveReview(store, domain, seller, true, patch)
    persist()
    return
  }
  throw new Error('This action requires the local app.')
}
