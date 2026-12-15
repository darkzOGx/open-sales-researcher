import { mkdtempSync, rmdirSync, unlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { emptyReview, type Page, type Profile, type Snapshot } from '../src/core.js'
import { Store } from '../src/store.js'

const seller: Profile = {
  id: 'cloud',
  name: 'Migration',
  offer: 'Cloud consulting',
  buyer: 'CTO',
  signals: ['migration'],
  exclusions: [],
}
const review = { ...emptyReview(), saved: true, note: "Check the founder's roadmap", known: ['rollout'] }
const domain = 'alpha.example'
const start = Date.UTC(2026, 11, 14, 17)
const week = 604_800_000

function check(day: number, status: Page['status'] = 'ok'): Snapshot {
  return {
    domain,
    name: 'Alpha',
    checkedAt: new Date(Date.UTC(2026, 11, day)).toISOString(),
    pages: [
      {
        url: 'https://alpha.example/',
        title: 'Alpha',
        kind: 'Homepage',
        status,
        publishedAt: null,
        passages: status === 'ok' ? ['An announcement'] : [],
      },
    ],
  }
}

describe('Store', () => {
  let store: Store
  beforeEach(() => {
    store = new Store(':memory:')
  })
  afterEach(() => store.close())

  it('keeps reviews separate across profiles and independent of the live account list', () => {
    store.saveProfile(seller)
    store.saveProfile({ ...seller, id: 'second' })
    const edited = { ...seller, offer: 'Migration planning' }
    store.saveProfile(edited)
    expect(store.profiles()).toEqual([edited, { ...seller, id: 'second' }])
    store.saveReview(seller.id, domain, review)
    store.remove(domain)
    expect(store.getReview(seller.id, domain)).toEqual(review)
    expect(store.getReview('second', domain)).toEqual(emptyReview())
    expect(store.domains()).toEqual([])
  })

  it('resumes pending checks in order after a restart and keeps the prior result on refresh', () => {
    const dir = mkdtempSync(join(tmpdir(), 'osr-store-'))
    const filename = join(dir, 'nested', 'sales.sqlite')
    try {
      store.close()
      store = new Store(filename)
      store.enqueue([domain, 'beta.example', domain])
      store.finish(check(1))
      store.saveReview(seller.id, domain, review)
      store.enqueue([domain, 'beta.example'])
      store.weekly(true, start)
      store.close()
      store = new Store(filename)
      expect(store.domains()).toEqual([domain, 'beta.example'])
      expect(store.pending()).toEqual(['beta.example', domain])
      expect(store.snapshots(domain)).toEqual([check(1)])
      expect(store.getReview(seller.id, domain)).toEqual(review)
      expect(store.nextRefresh()).toBe(start + week)
      const late = start + 4 * week + 500
      const second = new Store(filename)
      try {
        expect(store.queueIfDue(late)).toBe(true)
        expect(second.queueIfDue(late)).toBe(false)
        expect(second.nextRefresh()).toBe(late + week)
        expect(second.pending()).toEqual(['beta.example', domain])
      } finally {
        second.close()
      }
    } finally {
      store.close()
      unlinkSync(filename)
      rmdirSync(dirname(filename))
      rmdirSync(dir)
    }
  })

  it('only queues live accounts at the weekly deadline, without duplicating pending work', () => {
    const other = 'beta.example'
    store.saveReview(seller.id, 'sample.example', review)
    store.enqueue([domain, other])
    store.finish(check(1))
    expect(store.nextRefresh()).toBeNull()
    expect(store.queueIfDue(start)).toBe(false)
    store.weekly(true, start)
    expect(store.queueIfDue(start + week - 1)).toBe(false)
    expect(store.pending()).toEqual([other])
    expect(store.queueIfDue(start + week)).toBe(true)
    expect(store.pending()).toEqual([other, domain])
    expect(store.nextRefresh()).toBe(start + 2 * week)
    store.finish(check(2))
    expect(store.queueIfDue(start + week)).toBe(false)
    expect(store.pending()).toEqual([other])
    store.weekly(false)
    expect(store.nextRefresh()).toBeNull()
    expect(store.queueIfDue(start + 2 * week)).toBe(false)
    expect(store.pending()).toEqual([other])
  })

  it('clears automatic refresh when the last live account is removed', () => {
    store.enqueue([domain, 'beta.example'])
    store.weekly(true, start)
    store.remove(domain)
    expect(store.nextRefresh()).toBe(start + week)
    store.remove('beta.example')
    expect(store.nextRefresh()).toBeNull()
    store.enqueue([domain])
    store.finish(check(1))
    expect(store.queueIfDue(start + week)).toBe(false)
    expect(store.pending()).toEqual([])
  })

  it('rolls back the dequeue if the snapshot cannot be written', () => {
    store.enqueue([domain])
    expect(() => store.finish({ ...check(1), checkedAt: 'invalid' })).toThrow()
    expect(store.pending()).toEqual([domain])
    expect(store.snapshots(domain)).toEqual([])
    store.finish(check(2))
    expect(store.pending()).toEqual([])
    expect(store.snapshots(domain)).toEqual([check(2)])
  })

  it('retains the last usable snapshot through an outage, bounding older results', () => {
    for (let day = 1; day <= 20; day++) {
      store.enqueue([domain])
      store.finish(check(day, day <= 2 ? 'ok' : 'blocked'))
    }
    const history = store.snapshots(domain)
    expect(history).toHaveLength(13)
    expect(history[0]).toEqual(check(20, 'blocked'))
    expect(history.at(-1)).toEqual(check(2))
    store.enqueue([domain])
    store.finish(check(21))
    expect(store.snapshots(domain)).toHaveLength(12)
    expect(store.snapshots(domain)[0]).toEqual(check(21))
  })

  it('removes a single live account, including its pending check, and ignores late results', () => {
    const other = 'beta.example'
    store.enqueue([domain, other])
    store.finish(check(1))
    store.enqueue([domain])
    store.saveReview(seller.id, domain, review)
    store.saveReview(seller.id, other, review)
    store.remove(domain)
    store.finish(check(2))
    expect(store.pending()).toEqual([other])
    expect(store.domains()).toEqual([other])
    expect(store.snapshots(domain)).toEqual([])
    expect(store.getReview(seller.id, domain)).toEqual(emptyReview())
    expect(store.getReview(seller.id, other)).toEqual(review)
  })
})
