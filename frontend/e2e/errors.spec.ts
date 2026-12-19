import type { Route } from '@playwright/test'
import { expect, test } from './fixtures'
import { APP } from './app'
import { VIEWPORTS, open } from './helpers'

const DOWN = 'API not reachable'

test.beforeEach(async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
})

test('unknown team: /teams/zzz/ shows "Team not found" with a way to the team list', async ({
  page,
}) => {
  await page.goto('/teams/zzz/')
  await expect(page.getByRole('heading', { name: 'Team not found' })).toBeVisible()
  await page.getByRole('main').getByRole('link', { name: 'Choose team' }).click()
  await expect(page).toHaveURL((u) => u.pathname === '/teams')
})

for (const [why, answer] of [
  ['answering 500', (r: Route) => r.fulfill({ status: 500, json: {} })],
  ['not answering', (r: Route) => r.abort()],
] as const) {
  test(`team list down: /teams with the team list ${why} shows the API screen with a retry, and the retry brings the list`, async ({
    page,
  }) => {
    await page.route('**/api/teams', answer)
    await page.goto('/teams')
    await expect(page.getByRole('heading', { name: DOWN })).toBeVisible()
    await page.unroute('**/api/teams')
    await page.getByRole('button', { name: 'Try again' }).click()
    await expect(page.getByRole('heading', { name: DOWN })).toHaveCount(0)
    await expect(
      page
        .getByRole('main')
        .getByRole('button')
        .filter({ hasText: /\d+ games/ })
        .first(),
    ).toBeVisible()
  })
}

test('layout error: a team page with the team list answering 500 shows the API screen, not a blank page', async ({
  page,
}) => {
  await page.route('**/api/teams', (r) => r.fulfill({ status: 500, json: {} }))
  await page.goto(`${APP.teamPath}/`)
  await expect(page.getByRole('main').getByRole('heading', { name: DOWN })).toBeVisible()
  await page.waitForLoadState('networkidle')
  await expect(page.getByRole('main').getByRole('heading', { name: DOWN })).toBeVisible()
  await expect(page.getByRole('main').getByRole('button', { name: 'Try again' })).toBeVisible()
})

test('loading: /, a team page and /teams show the shell, the Riot notice and a skeleton while the team list loads', async ({
  page,
}) => {
  await page.addInitScript((team) => localStorage.setItem('team', team), APP.team)
  const held: Route[] = []
  await page.route('**/api/teams', (r) => void held.push(r))
  for (const path of ['/', `${APP.teamPath}/`, '/teams']) {
    await page.goto(path)
    await expect(page.getByRole('main').getByRole('status', { name: 'Loading' })).toBeVisible()
    await expect(
      page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Accuracy' }),
    ).toBeVisible()
    await expect(page.locator('footer')).toContainText("isn't endorsed by Riot Games")
  }
  await page.unroute('**/api/teams')
  await Promise.all(held.map((r) => r.continue().catch(() => {})))
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Who are you preparing for?')
})

test('page error: Players shows the error notice for a failed answer and the API banner for no answer, each with a retry that shows the page', async ({
  page,
}) => {
  const players = `**/api/teams/${APP.team}/players*`
  await page.route(players, (r) => r.fulfill({ status: 500, json: {} }))
  await page.goto(APP.anyPage)
  const notice = page.getByRole('alert').filter({ hasText: 'Could not load this page' })
  await expect(notice).toBeVisible()
  await page.unroute(players)
  await notice.getByRole('button', { name: 'Try again' }).click()
  await expect(notice).toHaveCount(0)
  await expect(page.locator('main')).toContainText(/\d+\/\d+ games/)
  await page.route(players, (r) => r.abort())
  await page.goto(APP.anyPage)
  await expect(page.getByRole('heading', { name: DOWN })).toBeVisible()
  await expect(page.locator('h1').first()).toHaveText('Players')
  await page.unroute(players)
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('heading', { name: DOWN })).toHaveCount(0)
  await expect(page.locator('main')).toContainText(/\d+\/\d+ games/)
})

test('unknown page: inside and outside /teams the 404 page offers a way to Start', async ({
  page,
}) => {
  for (const path of [`${APP.teamPath}/nope`, '/nope']) {
    await page.goto(path)
    await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible()
    await expect(page).toHaveURL((u) => u.pathname === path)
    await expect(
      page.getByRole('main').getByRole('link', { name: 'Start', exact: true }),
    ).toBeVisible()
  }
})

test('same team: the Draft board with vs equal to the scouted team shows the Us picker, not an error', async ({
  page,
}) => {
  await open(page, `${APP.teamPath}/draft?vs=${APP.team}`)
  await expect(page.locator('main').getByRole('button', { name: /^Us / })).toContainText(
    'Pick a team',
  )
  await expect(page.getByText(/Pick your team as Us/)).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('old param: opponent becomes vs on Head to head and is dropped on Players', async ({
  page,
}) => {
  await open(page, `${APP.teamPath}/matchup?opponent=lyon`)
  await expect(page).toHaveURL(
    (u) => u.searchParams.get('vs') === 'lyon' && !u.searchParams.has('opponent'),
  )
  await open(page, `${APP.anyPage}?opponent=lyon`)
  await expect(page).toHaveURL(
    (u) =>
      u.pathname === APP.anyPage && !u.searchParams.has('opponent') && !u.searchParams.has('vs'),
  )
})
