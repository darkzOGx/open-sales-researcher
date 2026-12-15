#!/usr/bin/env node
import dotenv from 'dotenv'
import { Store } from './store.js'
import { seed } from './workspace.js'
import { serve } from './server.js'
import { runCli } from './cli.js'
dotenv.config({ quiet: true })

const args = process.argv.slice(2)
const store = new Store(process.env.OSR_DB || '.osr/accounts.sqlite')
try {
  seed(store)
  if (args[0] === 'serve') {
    const port = Number(process.env.PORT || 4317)
    const app = await serve(store, port, args.includes('--dev'))
    console.log('Open Sales Researcher · ' + app.url)
    await new Promise<void>((resolve) => {
      process.once('SIGTERM', resolve)
      process.once('SIGINT', resolve)
    })
    await app.close()
  } else await runCli(args, store)
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Research failed.')
  process.exitCode = 1
} finally {
  store.close()
}
