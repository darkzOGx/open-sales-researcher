import { readFile } from 'node:fs/promises'
import { expect, test as base, type Page } from '@playwright/test'

const row = (page: Page, name: string) => page.locator('button.account').filter({ hasText: name })
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

// Run at the Pages project path. Block unexpected requests before any visitor input can leave.
const test = base.extend({
  page: async ({ page, context, baseURL }, use) => {
    const unexpected: string[] = []
    await context.route('**/*', (route) => {
      const req = route.request()
      const url = req.url()
      if (
        baseURL &&
        url.startsWith(baseURL) &&
        req.method() === 'GET' &&
        (url === baseURL ||
          url === baseURL + 'mark.svg' ||
          url === baseURL + 'landscape.webp' ||
          /^assets\/[\w.-]+\.(js|css|woff2)$/.test(url.slice(baseURL.length)))
      )
        return route.continue()
      unexpected.push(url)
      return route.abort()
    })
    await page.goto('./')
    await expect(row(page, 'Northstar Labs')).toBeVisible()
    await use(page)
    expect(unexpected).toEqual([])
  },
})

test('tour opens the relevant evidence, then applies a new offer to the same data', async ({ page }) => {
  const tour = button(page, 'Take a tour')
  const brief = page.getByRole('region', { name: 'Account details' })
  await tour.click()
  await page.getByRole('button', { name: /Northstar moved up/ }).click()
  await expect(brief.getByText(/40 services on Amazon ECS/)).toBeVisible()
  await tour.click()
  await page.getByRole('button', { name: /Check a hiring signal/ }).click()
  await expect(brief.getByText(/We’re hiring a platform engineer/)).toBeVisible()
  await tour.click()
  await page.getByRole('button', { name: /Switch to a payroll offer/ }).click()
  await expect(brief.getByRole('heading', { name: 'Fieldwork' })).toBeVisible()
  await expect(page.getByLabel('Seller profile', { exact: true })).toContainText('Global payroll')
  await page.getByLabel('Review date').click()
  await button(page, 'Dec 7, 2026').click()
  await expect(row(page, 'Fieldwork')).toContainText('Watch')
  await button(page, 'Return to latest').click()
  await expect(row(page, 'Fieldwork')).toContainText('Pursue')
})

test('keeps reviews in the current tab across reloads and restores the demo on reset', async ({
  page,
  context,
  browser,
  baseURL,
}) => {
  await expect(button(page, 'Take a tour')).toBeVisible()
  await expect(button(page, 'Import accounts')).toHaveCount(0)
  const note = page.getByRole('textbox', { name: 'Private note' })
  await row(page, 'Cove Health').click()
  await button(page, 'Notes').click()
  await note.fill('Check the hiring plan.')
  await button(page, 'Save note').click()
  await button(page, 'Add to shortlist').click()
  await expect(button(page, 'Remove from shortlist')).toBeVisible()
  await page.reload()
  await row(page, 'Cove Health').click()
  await button(page, 'Notes').click()
  await expect(note).toHaveValue('Check the hiring plan.')
  await expect(button(page, 'Remove from shortlist')).toBeVisible()

  const checkFresh = async (visitor: Page) => {
    await row(visitor, 'Cove Health').click()
    await expect(button(visitor, 'Add to shortlist')).toBeVisible()
    await button(visitor, 'Notes').click()
    await expect(visitor.getByRole('textbox', { name: 'Private note' })).toHaveValue('')
  }
  for (const visitor of [await context.newPage(), await browser.newPage({ baseURL })]) {
    try {
      await visitor.goto('./')
      await checkFresh(visitor)
    } finally {
      await visitor.close()
    }
  }
  await button(page, 'Reset demo').click()
  await page.getByRole('dialog').getByRole('button', { name: 'Reset demo' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await checkFresh(page)
  await page.reload()
  await checkFresh(page)
})

test('exports only matching accounts after a profile switch and opens the mobile draft', async ({
  page,
}) => {
  await page.getByLabel('Seller profile', { exact: true }).click()
  await button(page, 'Global payroll').click()
  await expect(row(page, 'Fieldwork')).toContainText('Pursue')
  await expect(row(page, 'Northstar Labs')).toContainText('Watch')
  await page.getByRole('searchbox').fill('Fieldwork')
  const download = page.waitForEvent('download')
  await page.getByText('Export CSV', { exact: true }).click()
  const csv = await readFile(await (await download).path(), 'utf8')
  expect(csv.trim().split(/\r?\n/)).toHaveLength(2)
  expect(csv).toContain('"Fieldwork","fieldwork.example","Pursue"')
  await page.setViewportSize({ width: 390, height: 844 })
  await row(page, 'Fieldwork').click()
  await button(page, 'Draft outreach').click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('textbox')).toHaveValue(/first employees/i)
  await expect(dialog.getByText('Refine with AI')).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
