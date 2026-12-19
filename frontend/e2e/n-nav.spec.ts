import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { APP } from './app'
import { VIEWPORTS, open } from './helpers'

const team = APP.team
const pages = ['draft', 'players', 'jungle', 'objectives', 'maps', 'economy', 'matchup', 'report']
const teamsApi = (u: URL) => u.pathname === '/api/teams'
const kept: Record<string, Record<string, string>> = {
  start: { vs: 'lyon', side: 'blue' },
  draft: { vs: 'lyon' },
  players: { side: 'blue' },
  jungle: {},
  objectives: { side: 'blue' },
  maps: {},
  economy: { side: 'blue' },
  matchup: { vs: 'lyon' },
  report: { vs: 'lyon' },
}
const teamCard = (page: Page) =>
  page
    .locator('aside')
    .getByRole('button', { name: new RegExp(`^${team.slice(0, 2)}`, 'i') })
    .first()

const pickT1 = async (page: Page) => {
  await page.getByRole('textbox', { name: 'Search teams' }).fill('T1')
  await page
    .getByRole('main')
    .getByRole('listitem')
    .getByRole('button', { name: /T1/ })
    .first()
    .click()
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
})

test('the canonical address of a team page keeps the team in the path', async ({ page }) => {
  await open(page, `/teams/${team}/players?window=all`)
  await expect(page).toHaveURL(
    (u) => u.pathname === `/teams/${team}/players` && !u.searchParams.has('team'),
  )
  await expect(page.locator('h1').first()).toHaveText('Players')
})

for (const name of pages) {
  test(`the old link /${name}?team= redirects with its filters and without team`, async ({
    page,
  }) => {
    await page.goto('/about')
    await page.goto(`/${name}?team=${team}&window=all&side=blue`)
    await expect(page).toHaveURL(
      (u) =>
        u.pathname === `/teams/${team}/${name}` &&
        !u.searchParams.has('team') &&
        u.searchParams.get('window') === 'all',
    )
    await page.goBack()
    await expect(page).toHaveURL((u) => u.pathname === '/about')
  })
}

test('the old link / with a team opens that team and keeps its filters', async ({ page }) => {
  await page.goto(`/?team=${team}&window=all`)
  await expect(page).toHaveURL(
    (u) =>
      u.pathname === `/teams/${team}` &&
      u.searchParams.get('window') === 'all' &&
      !u.searchParams.has('team'),
  )
})

test('the old link /reference reaches Accuracy with no team', async ({ page }) => {
  await page.goto('/reference')
  await expect(page).toHaveURL((u) => u.pathname === '/accuracy')
  await expect(page.locator('h1').first()).toBeVisible()
})

test('with a saved team, / and an old page link open that team', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('team', 't1'))
  await page.goto('/')
  await expect(page).toHaveURL((u) => u.pathname === '/teams/t1')
  await page.goto('/players?window=all')
  await expect(page).toHaveURL(
    (u) => u.pathname === '/teams/t1/players' && u.searchParams.get('window') === 'all',
  )
})

test('an old page link with no team lands on the list, and the pick lands on that page with its side and no window', async ({
  page,
}) => {
  await page.goto('/objectives?window=all&side=blue')
  await expect(page).toHaveURL(
    (u) =>
      u.pathname === '/teams' &&
      u.searchParams.get('from') === '/objectives' &&
      u.searchParams.get('window') === 'all',
  )
  await pickT1(page)
  await expect(page).toHaveURL(
    (u) =>
      u.pathname === '/teams/t1/objectives' &&
      !u.searchParams.has('window') &&
      u.searchParams.get('side') === 'blue',
  )
})

test('Accuracy and About open with no team in the path', async ({ page }) => {
  for (const path of ['/accuracy', '/about']) {
    await open(page, path)
    await expect(page).toHaveURL((u) => u.pathname === path)
  }
})

test('the last team is saved once its page has opened', async ({ page }) => {
  await open(page, '/teams/t1')
  expect(await page.evaluate(() => localStorage.getItem('team'))).toBe('t1')
})

test('an unknown team shows "Team not found", saves nothing and offers the team list', async ({
  page,
}) => {
  await page.goto('/teams/no-such-team/players')
  await expect(page.getByRole('heading', { name: 'Team not found' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'API not reachable' })).toHaveCount(0)
  expect(await page.evaluate(() => localStorage.getItem('team'))).toBeNull()
  await page.getByRole('main').getByRole('link', { name: 'Choose team' }).click()
  await expect(page).toHaveURL((u) => u.pathname === '/teams')
})

test('a team list that answers 429 shows the API banner, never "Team not found", and recovers on retry', async ({
  page,
}) => {
  let limited = true
  await page.route(teamsApi, (r) =>
    limited
      ? r.fulfill({
          status: 429,
          contentType: 'application/json',
          body: JSON.stringify({ code: 'rate_limited', params: {} }),
        })
      : r.fallback(),
  )
  await page.goto(`/teams/${team}/players`)
  await expect(page.getByRole('heading', { name: 'API not reachable' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Team not found' })).toHaveCount(0)
  limited = false
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.locator('h1').first()).toHaveText('Players')
  await expect(page.getByRole('heading', { name: 'API not reachable' })).toHaveCount(0)
})

test('a cached 429 list is asked again when a team page opens', async ({ page }) => {
  let limited = true
  await page.addInitScript(() => localStorage.setItem('team', 't1'))
  await page.route(teamsApi, (r) =>
    limited
      ? r.fulfill({
          status: 429,
          contentType: 'application/json',
          body: JSON.stringify({ code: 'rate_limited', params: {} }),
        })
      : r.fallback(),
  )
  await open(page, '/about')
  limited = false
  await page.locator('aside').getByRole('link', { name: APP.name }).click()
  await expect(page).toHaveURL((u) => u.pathname === '/teams/t1')
  await expect(page.locator('h1').first()).toHaveText(/^Scouting /)
})

test('a team list that fails on the network shows the API banner and recovers on retry', async ({
  page,
}) => {
  let down = true
  await page.route(teamsApi, (r) => (down ? r.abort() : r.fallback()))
  await page.goto(`/teams/${team}/maps`)
  await expect(page.getByRole('heading', { name: 'API not reachable' })).toBeVisible({
    timeout: 20_000,
  })
  await expect(page.getByRole('heading', { name: 'Team not found' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(1)
  down = false
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.locator('h1').first()).toHaveText('Vision and fights')
  await expect(page.getByRole('heading', { name: 'API not reachable' })).toHaveCount(0)
})

test('back and forward move between team pages', async ({ page }) => {
  await open(page, `/teams/${team}?window=all`)
  await page.locator('aside nav').getByRole('link', { name: 'Players', exact: true }).click()
  await expect(page).toHaveURL((u) => u.pathname === `/teams/${team}/players`)
  await page.goBack()
  await expect(page).toHaveURL((u) => u.pathname === `/teams/${team}`)
  await expect(page.locator('h1').first()).toHaveText(/^Scouting /)
  await page.goForward()
  await expect(page).toHaveURL((u) => u.pathname === `/teams/${team}/players`)
  await expect(page.locator('h1').first()).toHaveText('Players')
})

test('a report draft saved under the key of today is found through the old link', async ({
  page,
}) => {
  const draft = {
    cover: [],
    later: [],
    hidden: [],
    off: {},
    own: {},
    text: { 'tendencies/title': 'Draft saved before the move' },
  }
  await page.addInitScript(
    ([key, value]) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, value)
    },
    [`report-draft:lol:${team}:lyon:all`, JSON.stringify(draft)],
  )
  await page.goto(`/report?team=${team}&opponent=lyon&window=all`)
  await expect(page).toHaveURL((u) => u.pathname === `/teams/${team}/report`)
  await expect(page.getByText('Draft saved before the move').first()).toBeVisible({
    timeout: 20_000,
  })
})

for (const name of ['start', ...pages]) {
  test(`changing team on ${name} keeps the page and its own filters, and drops the window of the old team`, async ({
    page,
  }) => {
    const here = name === 'start' ? `/teams/${team}` : `/teams/${team}/${name}`
    await open(page, `${here}?window=all&side=blue&vs=lyon`)
    await teamCard(page).click()
    const dialog = page.getByRole('dialog', { name: 'Who are you preparing for?' })
    await dialog.getByRole('textbox', { name: 'Search teams' }).fill('T1')
    await dialog.getByRole('button', { name: /T1/ }).first().click()
    await expect(page).toHaveURL((u) => u.pathname === here.replace(team, 't1'))
    expect(Object.fromEntries(new URL(page.url()).searchParams)).toEqual(kept[name])
  })
}

test('Start links keep the opponent of the page they leave', async ({ page }) => {
  await open(page, `/teams/${team}?window=all&vs=lyon`)
  const hrefs = await page
    .locator('main a.lift')
    .evaluateAll((a) => a.map((x) => (x as HTMLAnchorElement).href))
  expect(
    hrefs.some((h) => /\/matchup\?/.test(h) && new URL(h).searchParams.get('vs') === 'lyon'),
  ).toBe(true)
})
