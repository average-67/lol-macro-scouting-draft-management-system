import { expect, test } from './fixtures'
import { APP } from './app'
import { open } from './helpers'

/** Draftbook only: click to filter, the Vision phase control and minute chart, greyed opponents, surfaced API fields. */

const q = `team=${APP.team}`
const chips = (page: import('@playwright/test').Page) => page.getByRole('list', { name: 'Active filters' })

test('click to filter on Start: the blue side record sets side, a Fearless game sets game, each shows as a chip', async ({ page }) => {
  await open(page, `/?${q}&window=all`)
  await page.getByText(/^More on their draft/).click()
  await page.getByRole('button', { name: 'Filter by blue side' }).click()
  await expect(page).toHaveURL(/side=blue/)
  await expect(chips(page)).toContainText('Side: Blue')
  const game = page.getByRole('button', { name: 'Filter by game 2 of a series' })
  await game.focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL((u) => u.searchParams.get('game') === '2' && !u.searchParams.has('side'))
  await expect(chips(page)).toContainText('Game in series: 2')
  await expect(game).toHaveAttribute('aria-pressed', 'true')
})

test('click to filter on Objectives: a side in the table head sets side and shows as a chip', async ({ page }) => {
  await open(page, `/objectives?${q}&window=all`)
  await page.getByRole('button', { name: 'Filter by red side' }).first().click()
  await expect(page).toHaveURL(/side=red/)
  await expect(chips(page)).toContainText('Side: Red')
  await page.getByRole('button', { name: 'Filter by red side' }).first().click()
  await expect(page).not.toHaveURL(/side=/)
})

test('Vision: picking a phase asks the API for it, and the minute chart has x/n', async ({ page }) => {
  await open(page, `${APP.mapPage}?${q}&window=all`)
  const when = page.getByRole('group', { name: 'When in the game' })
  await expect(when.getByRole('button', { name: /^Whole game/ })).toHaveAttribute('aria-pressed', 'true')
  const asked = page.waitForRequest((r) => r.url().includes('/maps/wards') && r.url().includes('phase=laning'))
  await when.getByRole('button', { name: /^Laning/ }).click()
  await asked
  await expect(when.getByRole('button', { name: /^Laning/ })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText(/^Most at minute \d+: \d+\/\d+ control wards$/)).toBeVisible()
})

test('Vision: a phase with no kept cell is greyed with its reason in view', async ({ page }) => {
  await page.route('**/api/teams/*/maps/wards*', async (route) => {
    const res = await route.fetch()
    const body = await res.json()
    body.phases = body.phases.map((p: { phase: string }) => (p.phase === 'late' ? { ...p, cells_kept: 0 } : p))
    await route.fulfill({ response: res, json: body })
  })
  await open(page, `${APP.mapPage}?${q}&window=all`)
  const late = page.getByRole('group', { name: 'When in the game' }).getByRole('button', { name: /^Late game/ })
  await expect(late).toHaveAttribute('aria-disabled', 'true')
  await expect(page.getByText(/^Late game: no map cell has 8\+ control wards/)).toBeVisible()
  await late.click({ force: true })
  await expect(late).toHaveAttribute('aria-pressed', 'false')
})

test('Head to head without an opponent: a wide team grid greys teams with no games in the window, reason shown', async ({ page }) => {
  await open(page, `/matchup?${q}&window=2026`)
  const grid = page.getByRole('region', { name: 'Pick the opponent' })
  await grid.getByRole('textbox', { name: 'Search teams' }).fill('T1')
  const t1 = grid.getByRole('button', { name: /^T1\b/ }).first()
  await expect(t1).toHaveAttribute('aria-disabled', 'true')
  await expect(t1).toContainText(/No games for T1 in Season 2026/)
})

test('surfaced fields: Economy shows raw CS per minute, Start pick bars name who plays it with x/n', async ({ page }) => {
  await open(page, `/economy?${q}&window=all`)
  await expect(page.getByRole('columnheader', { name: 'Raw' })).toBeVisible()
  await open(page, `/?${q}&window=all`)
  await page.getByText(/^More on their draft/).click()
  const card = page.locator('div').filter({ has: page.getByRole('heading', { name: 'Which champions do they lean on?' }) }).last()
  await expect(card.locator('.text-caption .xn').first()).toHaveText(/^\d+\/\d+$/)
})
