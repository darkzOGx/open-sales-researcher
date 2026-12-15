import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { emptyReview, type Profile, type Review, type Snapshot } from './core.js'

const week = 7 * 24 * 60 * 60 * 1000

export class Store {
  private readonly db: DatabaseSync

  constructor(filename: string) {
    if (filename !== ':memory:') mkdirSync(dirname(filename), { recursive: true })
    this.db = new DatabaseSync(filename)
    try {
      this.db.exec(`
                PRAGMA busy_timeout = 5000;
                PRAGMA foreign_keys = ON;
                PRAGMA journal_mode = WAL;

                CREATE TABLE IF NOT EXISTS profiles (
                    id TEXT PRIMARY KEY, data TEXT NOT NULL
                ) STRICT;
                CREATE TABLE IF NOT EXISTS accounts (domain TEXT PRIMARY KEY) STRICT;
                CREATE TABLE IF NOT EXISTS queue (
                    domain TEXT PRIMARY KEY REFERENCES accounts(domain) ON DELETE CASCADE
                ) STRICT;
                CREATE TABLE IF NOT EXISTS weekly_refresh (
                    id INTEGER PRIMARY KEY CHECK (id = 1), due INTEGER NOT NULL
                ) STRICT;
                CREATE TABLE IF NOT EXISTS snapshots (
                    id INTEGER PRIMARY KEY,
                    domain TEXT NOT NULL REFERENCES accounts(domain) ON DELETE CASCADE,
                    checked INTEGER NOT NULL, usable INTEGER NOT NULL, data TEXT NOT NULL
                ) STRICT;
                CREATE INDEX IF NOT EXISTS by_account ON snapshots(domain, checked DESC, id DESC);
                -- Demo accounts also have seller notes, but never enter the live queue.
                CREATE TABLE IF NOT EXISTS reviews (
                    domain TEXT NOT NULL, profile TEXT NOT NULL, data TEXT NOT NULL,
                    PRIMARY KEY (domain, profile)
                ) STRICT;
            `)
    } catch (error) {
      this.db.close()
      throw error
    }
  }

  close(): void {
    if (this.db.isOpen) this.db.close()
  }

  private transaction<T>(write: () => T): T {
    this.db.exec('BEGIN IMMEDIATE')
    try {
      const result = write()
      this.db.exec('COMMIT')
      return result
    } catch (error) {
      if (this.db.isTransaction) this.db.exec('ROLLBACK')
      throw error
    }
  }

  profiles(): Profile[] {
    return this.db
      .prepare('SELECT data FROM profiles ORDER BY rowid')
      .all()
      .map((row) => JSON.parse(String(row.data)) as Profile)
  }

  saveProfile(profile: Profile): void {
    this.db
      .prepare(
        `
            INSERT INTO profiles (id, data) VALUES (?, ?)
            ON CONFLICT (id) DO UPDATE SET data = excluded.data
        `,
      )
      .run(profile.id, JSON.stringify(profile))
  }

  domains(): string[] {
    return this.db
      .prepare('SELECT domain FROM accounts ORDER BY rowid')
      .all()
      .map((row) => String(row.domain))
  }

  enqueue(domains: string[]): void {
    const add = this.db.prepare('INSERT INTO accounts VALUES (?) ON CONFLICT DO NOTHING')
    const queue = this.db.prepare('INSERT INTO queue VALUES (?) ON CONFLICT DO NOTHING')
    this.transaction(() => {
      for (const domain of new Set(domains)) {
        add.run(domain)
        queue.run(domain)
      }
    })
  }

  pending(): string[] {
    return this.db
      .prepare('SELECT domain FROM queue ORDER BY rowid')
      .all()
      .map((row) => String(row.domain))
  }

  nextRefresh(): number | null {
    const row = this.db.prepare('SELECT due FROM weekly_refresh').get()
    return row ? Number(row.due) : null
  }

  weekly(enabled: boolean, now = Date.now()): void {
    if (enabled) {
      this.db.prepare('INSERT OR REPLACE INTO weekly_refresh (id, due) VALUES (1, ?)').run(now + week)
    } else {
      this.db.exec('DELETE FROM weekly_refresh')
    }
  }

  queueIfDue(now = Date.now()): boolean {
    return this.transaction(() => {
      // Claim at most one refresh after downtime, even if several weeks elapsed.
      const claimed = this.db
        .prepare('UPDATE weekly_refresh SET due = ? WHERE due <= ?')
        .run(now + week, now)
      if (!claimed.changes) return false
      this.db.exec('INSERT OR IGNORE INTO queue (domain) SELECT domain FROM accounts ORDER BY rowid')
      return true
    })
  }

  finish(snapshot: Snapshot): void {
    const { domain, checkedAt, pages } = snapshot
    const usable = pages.some((page) => page.status === 'ok' && page.passages.length > 0)
    this.transaction(() => {
      // An account can be removed while its network request is still in flight.
      if (!this.db.prepare('DELETE FROM queue WHERE domain = ?').run(domain).changes) return
      this.db
        .prepare(
          `
                INSERT INTO snapshots (domain, checked, usable, data) VALUES (?, ?, ?, ?)
            `,
        )
        .run(domain, Date.parse(checkedAt), Number(usable), JSON.stringify(snapshot))
      // Keep the last twelve checks and the last usable result through a prolonged outage.
      this.db
        .prepare(
          `
                DELETE FROM snapshots WHERE domain = ?
                AND id NOT IN (
                    SELECT id FROM snapshots WHERE domain = ? ORDER BY checked DESC, id DESC LIMIT 12
                )
                AND id IS NOT (
                    SELECT id FROM snapshots WHERE domain = ? AND usable = 1
                    ORDER BY checked DESC, id DESC LIMIT 1
                )
            `,
        )
        .run(domain, domain, domain)
    })
  }

  snapshots(domain: string): Snapshot[] {
    return this.db
      .prepare(
        `
            SELECT data FROM snapshots WHERE domain = ? ORDER BY checked DESC, id DESC
        `,
      )
      .all(domain)
      .map((row) => JSON.parse(String(row.data)) as Snapshot)
  }

  getReview(profileId: string, domain: string): Review {
    const row = this.db
      .prepare('SELECT data FROM reviews WHERE domain = ? AND profile = ?')
      .get(domain, profileId)
    return row ? (JSON.parse(String(row.data)) as Review) : emptyReview()
  }

  saveReview(profileId: string, domain: string, review: Review): void {
    this.db
      .prepare(
        `
            INSERT INTO reviews (domain, profile, data) VALUES (?, ?, ?)
            ON CONFLICT (domain, profile) DO UPDATE SET data = excluded.data
        `,
      )
      .run(domain, profileId, JSON.stringify(review))
  }

  remove(domain: string): void {
    this.transaction(() => {
      if (this.db.prepare('DELETE FROM accounts WHERE domain = ?').run(domain).changes) {
        this.db.prepare('DELETE FROM reviews WHERE domain = ?').run(domain)
        this.db.exec('DELETE FROM weekly_refresh WHERE NOT EXISTS (SELECT 1 FROM accounts)')
      }
    })
  }
}
