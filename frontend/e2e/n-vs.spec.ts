import { expect, test } from './fixtures'
import { APP } from './app'
import { VIEWPORTS, open } from './helpers'

const team = APP.team
const vs = 'lyon'
const draft = {
  cover: [],
  later: [],
  hidden: [],
  off: {},
  own: {},
  text: { 'tendencies/title': 'Draft saved under the old key' },
}
const saved = (key: string) => [key, JSON.stringify(draft)] as const

test.beforeEach(async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
})

for (const name of ['matchup', 'draft', 'report']) {
  test(`/teams/${team}/${name}?opponent= lands on ?vs= with its other filters`, async ({
    page,
  }) => {
    await page.goto('/about')
    await page.goto(`/teams/${team}/${name}?window=all&opponent=${vs}`)
    await expect(page).toHaveURL(
      (u) =>
        u.pathname === `/teams/${team}/${name}` &&
        u.searchParams.get('vs') === vs &&
        u.searchParams.get('window') === 'all' &&
        !u.searchParams.has('opponent'),
    )
    await page.goBack()
    await expect(page).toHaveURL((u) => u.pathname === '/about')
  })

  test(`the pre-path link /${name}?team=&opponent= lands on ?vs=`, async ({ page }) => {
    await page.goto(`/${name}?team=${team}&window=all&opponent=${vs}`)
    await expect(page).toHaveURL(
      (u) =>
        u.pathname === `/teams/${team}/${name}` &&
        u.searchParams.get('vs') === vs &&
        u.searchParams.get('window') === 'all' &&
        !u.searchParams.has('opponent') &&
        !u.searchParams.has('team'),
    )
  })
}

test('an old link with opponent= on Start keeps it as vs', async ({ page }) => {
  await page.goto(`/teams/${team}?window=all&opponent=${vs}`)
  await expect(page).toHaveURL(
    (u) =>
      u.pathname === `/teams/${team}` &&
      u.searchParams.get('vs') === vs &&
      !u.searchParams.has('opponent'),
  )
})

test('on other pages opponent= is dropped and never becomes vs', async ({ page }) => {
  await page.goto(`/teams/${team}/players?window=all&opponent=${vs}`)
  await expect(page).toHaveURL(
    (u) =>
      u.pathname === `/teams/${team}/players` &&
      u.searchParams.get('window') === 'all' &&
      !u.searchParams.has('opponent') &&
      !u.searchParams.has('vs'),
  )
  await page.goto(`/players?team=${team}&window=all&opponent=${vs}`)
  await expect(page).toHaveURL(
    (u) =>
      u.pathname === `/teams/${team}/players` &&
      !u.searchParams.has('opponent') &&
      !u.searchParams.has('vs'),
  )
})

test('the API still gets opponent= for a vs= link', async ({ page }) => {
  const asked = page.waitForRequest(
    (r) => new URL(r.url()).pathname === `/api/teams/${team}/matchup`,
  )
  await page.goto(`/teams/${team}/matchup?window=all&vs=${vs}`)
  expect(new URL((await asked).url()).searchParams.get('opponent')).toBe(vs)
})

for (const link of [
  `/report?team=${team}&opponent=${vs}&window=all`,
  `/teams/${team}/report?opponent=${vs}&window=all`,
  `/teams/${team}/report?vs=${vs}&window=all`,
]) {
  test(`a report draft saved under the key of today opens through ${link.replace(team, '<team>').replace(vs, '<vs>')}`, async ({
    page,
  }) => {
    await page.addInitScript(
      ([key, value]) => {
        if (!localStorage.getItem(key)) localStorage.setItem(key, value)
      },
      saved(`report-draft:lol:${team}:${vs}:all`),
    )
    await page.goto(link)
    await expect(page).toHaveURL(
      (u) => u.pathname === `/teams/${team}/report` && u.searchParams.get('vs') === vs,
    )
    await expect(page.getByText('Draft saved under the old key').first()).toBeVisible({
      timeout: 20_000,
    })
  })
}

test('a draft saved for a report with no opponent opens when your team is not in the data', async ({
  page,
}) => {
  await page.addInitScript(
    ([key, value]) => {
      localStorage.setItem('my-team', 'none')
      if (!localStorage.getItem(key)) localStorage.setItem(key, value)
    },
    saved(`report-draft:lol:${team}:none:all`),
  )
  await page.goto(`/teams/${team}/report?window=all`)
  await expect(page.getByText('Draft saved under the old key').first()).toBeVisible({
    timeout: 20_000,
  })
})

test('a remembered team refills vs after the team changes and my-team keeps its key', async ({
  page,
}) => {
  await page.addInitScript((t) => localStorage.setItem('my-team', t), vs)
  await open(page, `/teams/${vs}/matchup?window=all`)
  await expect(page).toHaveURL((u) => u.pathname === `/teams/${vs}/matchup`)
  expect(new URL(page.url()).searchParams.has('vs')).toBe(false)
  await page
    .locator('aside')
    .getByRole('link', { name: new RegExp(`^${vs}`, 'i') })
    .first()
    .click()
  await expect(page).toHaveURL((u) => u.pathname === '/teams')
  await page.getByRole('textbox', { name: 'Search teams' }).fill('Cloud9 Kia')
  await page
    .getByRole('main')
    .getByRole('listitem')
    .getByRole('button', { name: /Cloud9 Kia/ })
    .first()
    .click()
  await expect(page).toHaveURL(
    (u) => u.pathname === `/teams/${team}/matchup` && u.searchParams.get('vs') === vs,
  )
  expect(await page.evaluate(() => localStorage.getItem('my-team'))).toBe(vs)
  expect(await page.evaluate(() => localStorage.getItem('team'))).toBe(team)
})
