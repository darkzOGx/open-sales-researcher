import type { Snapshot } from '../core.js'
import type { Store } from '../store.js'
import { crawl } from './crawl.js'

export async function runCheck(store: Store, domain: string) {
  let result: Snapshot
  try {
    result = await crawl(domain)
  } catch {
    result = {
      domain,
      name: domain,
      checkedAt: new Date().toISOString(),
      pages: [
        {
          kind: 'Homepage',
          status: 'failed',
          title: 'Homepage',
          passages: [],
          publishedAt: null,
          url: 'https://' + domain + '/',
          error: 'Could not complete this website check.',
        },
      ],
    }
  }
  store.finish(result)
}
