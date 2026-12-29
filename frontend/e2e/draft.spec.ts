import type { Page } from '@playwright/test'
import { test, expect } from './fixtures'
import { noOverflow, smoke, desktopDark, phoneDark } from './smoke'
import { APP } from './app'

desktopDark()

const path = `${APP.teamPath}/draft?vs=${APP.opponent}`

const step = (page: Page, n: number) => page.getByText(`Step ${n} of 20, phase 1`)
const tab = (page: Page, name: string) =>
  page.getByRole('group', { name: 'Show' }).getByText(name, { exact: true }).click()

test('asks for the opponent first', async ({ page }) => {
  const errors = await smoke(page, `${APP.teamPath}/draft`, 'Draft')
  await page
    .getByRole('main')
    .getByRole('link', { name: /Team Liquid/ })
    .click()
  await expect(page).toHaveURL(/vs=team-liquid/)
  await expect(page.getByRole('heading', { name: 'Cloud9 bans' })).toBeVisible()
  expect(errors).toEqual([])
})

test('the room comes first: choose, lock in, undo', async ({ page }) => {
  const errors = await smoke(page, path, 'Draft')
  await expect(page.getByRole('main').getByRole('heading', { level: 2 }).first()).toHaveText(
    'Cloud9 bans',
  )
  await expect(page.getByRole('button', { name: 'Ban', exact: true })).toBeDisabled()
  await page.getByRole('searchbox', { name: 'Find a champion' }).fill('ahr')
  await page.getByRole('button', { name: 'Ahri', exact: true }).click()
  await expect(step(page, 1)).toBeVisible()
  await page.getByRole('button', { name: 'Ban Ahri' }).click()
  await expect(step(page, 2)).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Team Liquid bans' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Ahri, banned this game' })).toBeDisabled()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(step(page, 1)).toBeVisible()
  expect(errors).toEqual([])
})

test('a suggestion fills the seat of its role, and a second click locks it in', async ({
  page,
}) => {
  const errors = await smoke(page, path, 'Draft')
  const top = page.locator('[data-rec=top]')
  for (let n = 1; n <= 6; n += 1) {
    await expect(step(page, n)).toBeVisible()
    await page.getByRole('button', { name: 'No ban' }).click()
  }
  await expect(page.getByRole('heading', { name: 'Cloud9 picks' })).toBeVisible()
  await top.click()
  const name = (await top.getAttribute('data-tip'))!.split('\n')[0]
  const seats = page.getByRole('region', { name: 'Cloud9, blue side' }).locator('[data-seat]')
  await expect(seats.filter({ hasText: name })).toHaveCount(1)
  await top.click()
  await expect(step(page, 8)).toBeVisible()
  await expect(seats.filter({ hasText: name })).toHaveCount(1)
  expect(errors).toEqual([])
})

test('the rest is behind tabs, and a ban keeps the open one', async ({ page }) => {
  const errors = await smoke(page, path, 'Draft')
  await expect(page.getByRole('heading', { name: 'How does Team Liquid draft?' })).toBeVisible()
  const grid = page.getByRole('table', { name: 'Team Liquid by game of the series' })
  await expect(grid.getByRole('columnheader', { name: /^Game 1/ })).toBeVisible()
  await expect(grid.getByText(/^\d+\/\d+$/).first()).toBeVisible()
  await tab(page, 'This step')
  const effect = page
    .locator('section')
    .filter({ has: page.getByRole('heading', { name: 'What if we ban it?' }) })
  for (const mark of ['Won when banned', 'Won when open'])
    await expect(effect.getByText(mark, { exact: true })).toBeVisible()
  await expect(effect.getByRole('button').nth(1)).toContainText(/\d+\/\d+.*\d+\/\d+/)
  await tab(page, 'Comfort picks')
  const title = page.getByRole('heading', { name: 'Which comfort picks are left?' })
  const card = await title.elementHandle()
  await page.getByRole('button', { name: 'No ban' }).click()
  await expect(step(page, 2)).toBeVisible()
  expect(await card!.evaluate((n) => n.isConnected)).toBe(true)
  expect(errors).toEqual([])
})

test('opens a past series on the match page, with our lists', async ({ page }) => {
  const errors = await smoke(page, path, 'Draft')
  await tab(page, 'Past series')
  const block = page
    .locator('section')
    .filter({ has: page.getByRole('heading', { name: /Would our lists have been right/ }) })
  const card = block
    .getByRole('listitem')
    .filter({ has: page.getByRole('link', { name: /, (won|lost|level) / }) })
    .first()
  await card.click({ position: { x: 100, y: 16 } })
  const calls = page
    .locator('section')
    .filter({ has: page.getByRole('heading', { name: 'Our calls' }) })
  await expect(calls.getByText(/In our list over the whole match: \d+%/)).toBeVisible()
  const miss = calls.getByRole('button', { name: /, not in our list/ }).first()
  await miss.click()
  await expect(miss).toHaveAttribute('aria-pressed', 'true')
  await expect(calls.getByText(/ took .+, not in our list/)).toBeVisible()
  expect(errors).toEqual([])
})

test.describe('phone', () => {
  phoneDark()

  test('the Draft page fits 390 px', async ({ page }) => {
    const errors = await smoke(page, path, 'Draft')
    await noOverflow(page)
    expect(errors).toEqual([])
  })
})
