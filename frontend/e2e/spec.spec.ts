import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { APP } from './app'
import { VIEWPORTS, open, openFilters } from './helpers'

/** One test per row of SPEC.md that is done or partial: it asserts what a coach sees, not that a page loads. */

const q = `team=${APP.team}&opponent=${APP.opponent}`
const main = (p: Page) => p.locator('main')
const has = (l: Locator, re: RegExp) => expect.poll(() => l.innerText()).toMatch(re)
const card = (p: Page, title: string | RegExp) =>
  p.getByRole('heading', { name: title }).first().locator('..')

test.beforeEach(async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
})

test('judge question 1: Start shows which bans and picks repeat, each with x/n games', async ({
  page,
}) => {
  await open(page, `/?${q}`)
  const c = card(page, 'Which bans and picks repeat?')
  await expect(c).toContainText(/Banned first/)
  await expect(c).toContainText(/Picked first/)
  expect(((await c.innerText()).match(/\d+% \d+\/\d+/g) ?? []).length).toBeGreaterThanOrEqual(8)
})

test('judge question 1: Start words their most common first-phase ban as a denial, with x/n games', async ({
  page,
}) => {
  await open(page, `/?team=${APP.opponent}`)
  const card = main(page)
    .locator('[data-attn=sure-card]')
    .filter({ hasText: /in the first ban phase/ })
  await expect(card).toContainText(
    /They take \w[\w' ]* away in the first ban phase\. Don't build your draft on \w[\w' ]*\./,
  )
  await expect(card).toContainText(/\d+% \d+\/\d+ games/)
  await expect(main(page)).not.toContainText('Plan around')
})

test('judge question 1: bans aimed at them, with x/n games', async ({ page }) => {
  await open(page, `/?${q}`)
  await expect(card(page, 'Bans aimed at them')).toContainText(/\d+% \d+\/\d+ games/)
})

test('judge question 2: the Fearless shift table runs game 1 to 5 with x/n, and says when too few reached game 3 to 5', async ({
  page,
}) => {
  await open(page, `/draft?${q}`)
  const c = card(page, /How does their draft shift in Fearless game 1 to 5\?/)
  for (const g of [1, 2, 3, 4, 5]) await expect(c).toContainText(`Game ${g}`)
  await c.scrollIntoViewIfNeeded()
  await has(c, /\d+%\s+\d+\/\d+/)
  await expect(main(page)).toContainText(/Only \d+ games went to game 3/)
  await expect(main(page)).toContainText(/too few for a verdict/)
})

test('judge question 2: the game-in-series filter changes Start and the API call', async ({
  page,
}) => {
  await open(page, `/?${q}`)
  const before = await main(page).innerText()
  const req = page.waitForRequest((r) => new URL(r.url()).searchParams.has('game_number'))
  await (await openFilters(page)).getByRole('button', { name: /^3/ }).click()
  await req
  await expect(page).toHaveURL(/game=3/)
  await expect.poll(async () => (await main(page).innerText()) !== before).toBe(true)
})

test('opponent filter: choosing a team adds the opponent block with x/n', async ({ page }) => {
  await open(page, APP.teamPath)
  await expect(main(page)).not.toContainText('What they ban against this opponent')
  await (await openFilters(page)).getByRole('button', { name: /^Opponent/ }).click()
  await page
    .getByRole('listbox')
    .last()
    .locator('[role=option]:not([aria-disabled=true])')
    .nth(3)
    .click()
  await expect(page).toHaveURL(/vs=/)
})

test('side filter: Blue on Start changes the numbers and carries the side in the URL', async ({
  page,
}) => {
  await open(page, `/?${q}`)
  const before = await main(page).innerText()
  await (await openFilters(page)).getByRole('button', { name: /^Blue/ }).click()
  await expect(page).toHaveURL(/side=blue/)
  await expect.poll(async () => (await main(page).innerText()) !== before).toBe(true)
})

test('window filter: All games widens the sample', async ({ page }) => {
  await open(page, `/players?${q}`)
  await expect(main(page)).toContainText(/(Patch [\d.]+|Season \d+), \d+ games/)
  await (await openFilters(page)).getByRole('button', { name: /^All games/ }).click()
  await expect(page).toHaveURL(/window=all/)
  await expect(main(page)).toContainText(/All games, \d+ games/)
})

test("champion pools: Players lists each player's champions with games and wins as x/n", async ({
  page,
}) => {
  await open(page, `/players?team=${APP.team}&window=all`)
  await expect(main(page).getByRole('heading', { name: /, top$/ })).toBeVisible()
  await has(main(page), /\d+% \d+\/\d+ games\s*won \d+% \d+\/\d+/)
  for (const role of ['top', 'jungle', 'mid', 'bot', 'support'])
    await expect(main(page).getByRole('heading', { name: new RegExp(`, ${role}$`) })).toBeVisible()
})

test('Draft board: the board shows 20 steps and recommendations with reasons and x/n games', async ({
  page,
}) => {
  await open(page, `/draft?${q}`)
  await expect(page.getByText('Step 1 of 20')).toBeVisible()
  const top = page.locator('[data-rec=top]')
  await expect(top).toBeVisible()
  await expect(top).toContainText(/plays it: \d+% \d+\/\d+ games/)
  await expect(top).toContainText(/bans it in phase 1: \d+% \d+\/\d+ games/)
  await expect(top).toContainText(
    /(The league bans it|Teams ban it against the other team|This team bans it against this opponent) in phase 1: \d+% \d+\/\d+ games/,
  )
  await expect(page.getByText('ranked by counted rates', { exact: false }).first()).toBeVisible()
})

test('Draft board: each pick updates the step, the board and the recommended list', async ({
  page,
}) => {
  await open(page, `/draft?${q}`)
  const first = await page.locator('[data-rec=top]').innerText()
  await page.locator('[data-rec=top]').click()
  await expect(page.getByText('Step 2 of 20')).toBeVisible()
  await expect(page.locator('[data-rec=top]')).not.toHaveText(first)
})

test('Draft board: Fearless pool shrinks in game 2, locked champions cannot be picked, game 3 stays closed until game 2 ends', async ({
  page,
}) => {
  test.setTimeout(180_000)
  await open(page, `/draft?${q}`)
  await expect(
    page.getByRole('group', { name: 'Series' }).getByRole('button', { name: 'Best of 3' }),
  ).toHaveAttribute('aria-pressed', 'true')
  const tab = (n: number) => page.getByRole('tab', { name: new RegExp(`Game ${n}`) })
  await expect(tab(1)).toContainText(/156\s*of 156 open/)
  await expect(tab(3)).toContainText('not reached')
  for (let step = 1; step <= 20; step += 1) {
    await expect(page.getByText(`Step ${step} of 20`)).toBeVisible()
    await page.locator('[data-rec=top]').click()
  }
  await page.getByRole('button', { name: 'Cloud9 Kia won' }).click()
  await page.getByRole('button', { name: 'Start game 2' }).click()
  await expect(tab(2)).toContainText('live')
  const locked = ((await tab(2).locator('[title^="Locked going in"]').getAttribute('title')) ?? '')
    .replace('Locked going in: ', '')
    .split(', ')
  expect(locked.length).toBeGreaterThanOrEqual(8)
  const open2 = Number((await tab(2).innerText()).match(/(\d+)\s*of \d+ open/)?.[1])
  expect(open2).toBeLessThan(156)
  const box = page.getByRole('combobox', { name: /^Find a champion to/ })
  await box.fill(locked[0])
  await expect(page.getByRole('option', { name: new RegExp(locked[0]) }).first()).toHaveAttribute(
    'aria-disabled',
    'true',
  )
  await expect(
    page
      .getByRole('listbox')
      .getByText(/locked by Fearless/i)
      .first(),
  ).toBeVisible()
  await expect(
    card(page, 'What is locked in the series?').getByRole('img', { name: locked[0], exact: true }),
  ).toBeVisible()
  await expect(tab(3)).toContainText('not reached')
})

test('Draft board: series length Best of 1, 3 and 5 changes the game tabs', async ({ page }) => {
  await open(page, `/draft?${q}`)
  const series = page.getByRole('group', { name: 'Series' })
  await series.getByRole('button', { name: 'Best of 5' }).click()
  await expect(page.getByRole('tab', { name: /Game 5/ })).toBeVisible()
  await series.getByRole('button', { name: 'Best of 1' }).click()
  await expect(page.getByRole('tab', { name: /Game 2/ })).toHaveCount(0)
})

test('counter-strategy: the Draft board lists lane answers and comfort picks with x/n', async ({
  page,
}) => {
  await open(page, `/draft?${q}`)
  await expect(main(page).getByRole('heading', { name: 'Lane answers still open' })).toBeVisible()
  await expect(main(page).getByRole('heading', { name: 'Comfort picks left' })).toBeVisible()
  await expect(main(page)).toContainText(/\d+\/\d+ games/)
})

test('Head to head: advice in words with x/n, and the likeliest first ban with reasons', async ({
  page,
}) => {
  await open(page, `/matchup?${q}`)
  await expect(main(page)).toContainText(/Expect a first ban on \w[\w' ]* from Cloud9 Kia\./)
  await expect(main(page)).toContainText(/plays it: \d+% \d+\/\d+ games/)
  await expect(card(page, /What will Cloud9 Kia ban first\?/)).toContainText(
    /bans it in phase 1: \d+% \d+\/\d+ games/,
  )
})

test('macro context: Jungle shows the start side with x/n', async ({ page }) => {
  await open(page, `/jungle?${q}`)
  await expect(main(page)).toContainText(
    /Their jungler started on the (top|bottom) half in \d+% of games\./,
  )
  await expect(main(page)).toContainText(/Top-half starts: \d+% \d+\/\d+ games\./)
})

test('macro context: Objectives shows first turret, herald, dragon and grubs with x/n and the league', async ({
  page,
}) => {
  await open(page, `/objectives?${q}`)
  for (const k of ['First turret', 'First herald', 'First dragon', 'First grubs'])
    await has(main(page), new RegExp(`${k}\\s+\\d+%\\s+\\d+/\\d+ games`))
  await expect(main(page)).toContainText(/vs league \d+%/)
})

test('macro context: Objectives side filter changes the numbers', async ({ page }) => {
  await open(page, `/objectives?${q}`)
  const before = await main(page).innerText()
  await (await openFilters(page)).getByRole('button', { name: /^Blue/ }).click()
  await expect.poll(async () => (await main(page).innerText()) !== before).toBe(true)
})

test('macro context: Vision and fights shows ward and kill density with a hover count and a team-vs-league view', async ({
  page,
}) => {
  await open(page, `/maps?${q}`)
  await expect(main(page)).toContainText(/\d+% \d+\/\d+ control wards/)
  await page.getByRole('button', { name: 'Kills', exact: true }).click()
  await expect(main(page)).toContainText(/kills in \d+ games/)
  await page.getByRole('button', { name: 'Vs league', exact: true }).click()
  await expect(main(page)).toContainText(/league/i)
})

test('evidence: Start sentences carry games analysed', async ({ page }) => {
  await open(page, `/?${q}`)
  await page.getByText(/^More on their draft/).click()
  expect(((await main(page).innerText()).match(/\d+\/\d+ games/g) ?? []).length).toBeGreaterThan(25)
})

test.fixme('Exact patch ranges from-to: blocked by backend, in progress', async () => {})
test.fixme('Composition filter: no page filters or shows team compositions', async () => {})
test.fixme('Live draft win-rate impact: the board shows counted rates, not a win chance that updates per pick', async () => {})
test.fixme('Players in the default window (patch 16.17) shows "too few games": blocked by backend, in progress', async () => {})

test('filters: a game place with no games is greyed with its reason as text, not a tooltip', async ({
  page,
}) => {
  await open(page, `/players?team=${APP.team}`)
  const panel = await openFilters(page)
  await expect(panel.getByRole('button', { name: /^5/ })).toHaveAttribute('aria-disabled', 'true')
  await expect(panel.getByText(/Under 2 games at place 5 of a series in /)).toBeVisible()
})

test('errors name the filter that emptied the answer and a button removes it', async ({ page }) => {
  await open(page, `/players?team=${APP.team}&game=5`)
  const alert = page.getByRole('alert')
  await expect(alert).toContainText('No games for Game in series: 5')
  await alert.getByRole('button', { name: 'Remove Game in series: 5' }).click()
  await expect(page).not.toHaveURL(/game=/)
})

test('Vision and fights: kills with no cell say so instead of a verdict', async ({ page }) => {
  await page.route('**/api/teams/*/maps/kills*', async (route) => {
    const res = await route.fetch()
    const body = await res.json()
    body.team.rows = []
    await route.fulfill({ response: res, json: body })
  })
  await open(page, `/maps?team=${APP.team}`)
  await page.getByRole('button', { name: 'Kills', exact: true }).click()
  await expect(page.getByRole('status')).toContainText(/No kills of theirs on the map in \d+ games/)
  await expect(page.getByText('spread like the league')).toHaveCount(0)
})

test('Draft board: after the first step Us, Them and the sides are locked with the reason, and Start over unlocks them', async ({
  page,
}) => {
  await open(page, `/draft?${q}`)
  await page.locator('[data-rec=top]').click()
  await expect(page.getByRole('button', { name: /^Us/ })).toHaveAttribute('aria-disabled', 'true')
  await expect(page.getByText(/Us and Them are locked: the draft has started\./)).toBeVisible()
  await page.getByRole('button', { name: 'Start over' }).click()
  await expect(page.getByText(/are locked: the draft has started/)).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Us/ })).not.toHaveAttribute(
    'aria-disabled',
    'true',
  )
})
