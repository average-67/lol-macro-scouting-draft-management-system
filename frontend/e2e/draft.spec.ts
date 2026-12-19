import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { APP } from './app'
import { VIEWPORTS, open, openFilters, watch } from './helpers'

// us = the opponent in the URL, them = the scouted team; the default series is best of 3.
const US = 'Cloud9 Kia'

async function playGame(page: Page, from = 1) {
  for (let step = from; step <= 20; step += 1) {
    await expect(page.getByText(`Step ${step} of 20`)).toBeVisible()
    await page.locator('[data-rec=top]').click()
  }
  await expect(page.getByText(/is drafted\. Who won\?/)).toBeVisible()
  // a full game always has their picks, so the written counter-plan and its reason for no win chance show
  await expect(page.getByRole('heading', { name: 'Counter-plan' })).toBeVisible()
  await expect(page.getByText('There is no live win chance here')).toBeVisible()
}

test('Draft board: plays a best of 3 from the top recommendations, locks picks, undoes, ends the series', async ({
  page,
}) => {
  test.setTimeout(240_000)
  const errors = watch(page)
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `/draft?team=${APP.team}&opponent=${APP.opponent}`)
  await expect(
    page.getByRole('group', { name: 'Series' }).getByRole('button', { name: 'Best of 3' }),
  ).toHaveAttribute('aria-pressed', 'true')

  // Undo takes one step back.
  for (const step of [1, 2, 3]) {
    await expect(page.getByText(`Step ${step} of 20`)).toBeVisible()
    await page.locator('[data-rec=top]').click()
  }
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByText('Step 3 of 20')).toBeVisible()
  await page.locator('[data-rec=top]').click()
  await expect(page.getByText('Step 4 of 20')).toBeVisible()
  await page.getByRole('button', { name: 'Start over' }).click()
  await expect(page.getByText('Step 1 of 20')).toBeVisible()

  // Game 1.
  await playGame(page)
  await page.getByRole('button', { name: `${US} won` }).click()
  await page.getByRole('button', { name: 'Start game 2' }).click()

  // Game 2 starts with game 1's picks locked, and the pool says so.
  const game2 = page.getByRole('tab', { name: /Game 2/ })
  await expect(game2).toContainText('live')
  await expect(game2.locator('[title^="Locked going in"]')).toHaveAttribute(
    'title',
    /Locked going in: .+/,
  )
  await expect(game2).not.toContainText('Nothing locked yet')
  await expect(page.getByText('Step 1 of 20')).toBeVisible()
  await playGame(page)
  await page.getByRole('button', { name: `${US} won` }).click()

  // Two wins in a best of 3 end it.
  await expect(page.getByText(/Series over: Cloud9 Kia 2 to 0/)).toBeVisible()
  expect(errors).toEqual([])
})

const field = (page: Page, label: string) =>
  page.locator('main').getByRole('button', { name: new RegExp(`^${label}:`) })

test('Draft board: with no team of yours the scouted team is Them and Us waits for a pick', async ({
  page,
}) => {
  await open(page, `/draft?team=${APP.team}`)
  await expect(field(page, 'Them')).toContainText(US)
  await expect(field(page, 'Us')).toContainText('Pick a team')
  await expect(page.getByText(/Pick your team as Us/)).toBeVisible()
  await expect(page.getByText('Step 1 of 20')).toHaveCount(0)
})

test('Draft board: a remembered team equal to the scouted one never sits on both sides', async ({
  page,
}) => {
  await page.addInitScript((t) => localStorage.setItem('my-team', t), APP.team)
  await open(page, `/draft?team=${APP.team}`)
  await expect(field(page, 'Them')).toContainText(US)
  await expect(page.getByText(/Pick your team as Us/)).toBeVisible()
})

test('Draft board: the older own-team key moves to my-team once, and the board follows a team change', async ({
  page,
}) => {
  await page.addInitScript((t) => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.removeItem('my-team')
      localStorage.setItem('draftbook-own-team', t)
      sessionStorage.setItem('seeded', '1')
    }
  }, APP.opponent)
  await open(page, `${APP.teamPath}/draft`)
  await expect(page.getByText('Step 1 of 20')).toBeVisible()
  expect(
    await page.evaluate(() => [
      localStorage.getItem('my-team'),
      localStorage.getItem('draftbook-own-team'),
    ]),
  ).toEqual([APP.opponent, null])
  await expect(field(page, 'Us')).not.toContainText(US)
  await page.locator('[data-rec=top]').click()
  await expect(page.getByText('Step 2 of 20')).toBeVisible()
  // a new scouted team from the sidebar starts a new series against it, without a reload
  await page.locator('aside a.tap').click()
  await expect(page).toHaveURL((u) => u.pathname === '/teams')
  await page.getByRole('textbox', { name: 'Search teams' }).fill('G2 Esports')
  await page
    .getByRole('main')
    .getByRole('listitem')
    .getByRole('button', { name: /G2 Esports/ })
    .first()
    .click()
  await expect(field(page, 'Them')).toContainText('G2 Esports')
  await expect(page.getByText('Step 1 of 20')).toBeVisible()
})

const VS = `${APP.teamPath}/draft?vs=lyon`
const THEM = 'Cloud9 Kia'

function lastPosts(page: Page) {
  const last: Record<string, { games?: { actions?: unknown[]; winner?: string | null }[] }> = {}
  page.on('request', (r) => {
    const kind = r.url().match(/\/api\/draft\/(board|fearless)$/)?.[1]
    if (kind && r.method() === 'POST') last[kind] = r.postDataJSON()
  })
  return () => [last.board, last.fearless].map((b) => b?.games?.at(-1)?.actions?.length)
}

async function takeSteps(page: Page, steps: number) {
  for (let step = 1; step <= steps; step += 1) {
    await expect(page.getByText(`Step ${step} of 20`)).toBeVisible()
    await page.locator('[data-rec=top]').click()
  }
}

test('Draft board: a missed ban takes its step with no champion, and Undo gives it back', async ({
  page,
}) => {
  const sent = lastPosts(page)
  await open(page, VS)
  await expect(page.getByText('Step 1 of 20')).toBeVisible()
  await page.getByRole('button', { name: 'Missed ban' }).click()
  await expect(page.getByText('Step 2 of 20')).toBeVisible()
  await expect(page.locator('[title="Ban, step 1: missed ban"]')).toBeVisible()
  await expect.poll(sent).toEqual([1, 1])
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByText('Step 1 of 20')).toBeVisible()
  await expect(page.locator('[title="Ban, step 1: missed ban"]')).toHaveCount(0)
  await expect.poll(sent).toEqual([0, 0])
})

test('Draft board: when the other team wins game 1 the loser picks first in game 2, and Undo goes back across the games', async ({
  page,
}) => {
  test.setTimeout(120_000)
  const sent = lastPosts(page)
  await open(page, VS)
  await takeSteps(page, 20)
  await page.getByRole('button', { name: `${THEM} won` }).click()
  await expect(page.getByText('LYON lost, so it picks first.')).toBeVisible()
  await page.getByRole('button', { name: 'Start game 2' }).click()
  await expect(page.getByText('Step 1 of 20')).toBeVisible()
  await expect(page.getByText('Red side, us, first pick')).toBeVisible()
  await expect(
    page.getByRole('group', { name: 'Picks first' }).getByRole('button', { name: 'LYON' }),
  ).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText('LYON bans next')).toBeVisible()
  await expect.poll(sent).toEqual([0, 0])
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByText('Game 1 is drafted. Who won?')).toBeVisible()
  await expect(page.getByRole('button', { name: `${THEM} won` })).toHaveAttribute(
    'aria-pressed',
    'false',
  )
  await expect(page.getByRole('tab', { name: /Game 2/ })).toContainText('not reached')
  await expect.poll(sent).toEqual([20, 20])
})

test('Draft board: the Game 1 tab shows the finished draft, and "Back to game 2" returns to the live one', async ({
  page,
}) => {
  test.setTimeout(120_000)
  await open(page, VS)
  await takeSteps(page, 20)
  await page.getByRole('button', { name: 'LYON won' }).click()
  await page.getByRole('button', { name: 'Start game 2' }).click()
  await takeSteps(page, 2)
  await page.getByRole('tab', { name: /Game 1/ }).click()
  await expect(page.getByText('Game 1 is finished: LYON won')).toBeVisible()
  await expect(page.getByText('Step 3 of 20')).toHaveCount(0)
  await page.getByRole('button', { name: 'Back to game 2' }).click()
  await expect(page.getByText('Step 3 of 20')).toBeVisible()
  await expect(page.getByRole('tab', { name: /Game 2/ })).toHaveAttribute('aria-selected', 'true')
})

test('Draft board: a window change keeps the series and its step', async ({ page }) => {
  const sent = lastPosts(page)
  await open(page, VS)
  await takeSteps(page, 3)
  await expect(page.getByText('Step 4 of 20')).toBeVisible()
  await (await openFilters(page)).getByRole('button', { name: /^All games/ }).click()
  await expect(page).toHaveURL((u) => u.searchParams.get('window') === 'all')
  await page.keyboard.press('Escape')
  await expect(page.getByText('Step 4 of 20')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Undo' })).toBeEnabled()
  await expect.poll(sent).toEqual([3, 3])
})

test('Draft board: after step 3 the Us field is disabled and says why', async ({ page }) => {
  await open(page, VS)
  await takeSteps(page, 3)
  const us = page.locator('main').getByRole('button', { name: /^Us:/ })
  await expect(us).toHaveAttribute('aria-disabled', 'true')
  await expect(us).toHaveAccessibleDescription(/Us and Them are locked: the draft has started\./)
  await us.click({ force: true })
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('option')).toHaveCount(0)
})

test('Draft board: at most one splash or loading art on the screen', async ({ page }) => {
  await open(page, VS)
  await expect(page.locator('[data-rec=top] img').first()).toBeVisible()
  const art = page.locator('img[src*="/champion/splash/"], img[src*="/champion/loading/"]')
  expect(await art.count()).toBeLessThanOrEqual(1)
  await expect(page.locator('[data-head] img').first()).toHaveAttribute('src', /\/img\/map\//)
})

test('Draft board: the heading names the sample behind the draft lists apart from the window', async ({
  page,
}) => {
  await open(page, VS)
  const note = page.locator('[data-head] [data-sample]')
  await expect(note).toContainText('The record and the Fearless history count these games.')
  await expect(note).toContainText(
    /The draft lists count each team's latest \d+ games, each player's latest \d+ and the league's latest \d+\./,
  )
})
