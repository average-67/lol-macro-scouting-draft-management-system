import { expect, test } from './fixtures'
import { APP } from './app'
import { open, openFilters, watch } from './helpers'

/** Draftbook only: click to filter, the Vision phase control and minute chart, greyed opponents, surfaced API fields. */

const q = `team=${APP.team}`
const chips = (page: import('@playwright/test').Page) =>
  page.getByRole('list', { name: 'Active filters' })

test('click to filter on Start: the blue side record sets side and shows as a chip', async ({
  page,
}) => {
  await open(page, `/?${q}&window=all`)
  await page.getByText(/^More on their draft/).click()
  const blue = page.getByRole('button', { name: 'Filter by blue side' })
  await blue.focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/side=blue/)
  await expect(chips(page)).toContainText('Side: Blue')
  await expect(blue).toHaveAttribute('aria-pressed', 'true')
})

test('click to filter on Objectives: a side in the table head sets side and shows as a chip', async ({
  page,
}) => {
  await open(page, `/objectives?${q}&window=all`)
  await page.getByRole('button', { name: 'Filter by red side' }).first().click()
  await expect(page).toHaveURL(/side=red/)
  await expect(chips(page)).toContainText('Side: Red')
  await page.getByRole('button', { name: 'Filter by red side' }).first().click()
  await expect(page).not.toHaveURL(/side=/)
})

test('Vision: picking a phase asks the API for it, and the minute chart has x/n', async ({
  page,
}) => {
  await open(page, `${APP.mapPage}?${q}&window=all`)
  const when = page.getByRole('group', { name: 'When in the game' })
  await expect(when.getByRole('button', { name: /^Whole game/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  const asked = page.waitForRequest(
    (r) => r.url().includes('/maps/wards') && r.url().includes('phase=laning'),
  )
  await when.getByRole('button', { name: /^Laning/ }).click()
  await asked
  await expect(when.getByRole('button', { name: /^Laning/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.getByText(/^Most at minute \d+: \d+\/\d+ control wards$/)).toBeVisible()
})

test('Vision: a phase with no kept cell is greyed with its reason in view', async ({ page }) => {
  await page.route('**/api/teams/*/maps/wards*', async (route) => {
    const res = await route.fetch()
    const body = await res.json()
    body.phases = body.phases.map((p: { phase: string }) =>
      p.phase === 'late' ? { ...p, cells_kept: 0 } : p,
    )
    await route.fulfill({ response: res, json: body })
  })
  await open(page, `${APP.mapPage}?${q}&window=all`)
  const late = page
    .getByRole('group', { name: 'When in the game' })
    .getByRole('button', { name: /^Late game/ })
  await expect(late).toHaveAttribute('aria-disabled', 'true')
  await expect(
    page.getByText(/^Late game: none of their control wards fall in this part of the game/),
  ).toBeVisible()
  await late.click({ force: true })
  await expect(late).toHaveAttribute('aria-pressed', 'false')
})

test('Head to head without an opponent: a wide team grid greys teams with no games in the window, reason shown', async ({
  page,
}) => {
  await open(page, `/matchup?${q}&window=2026`)
  await page
    .getByRole('region', { name: 'Pick your team' })
    .getByRole('button', { name: 'Which team are you?' })
    .click()
  const grid = page.getByRole('dialog', { name: 'Which team are you?' })
  await grid.getByRole('textbox', { name: 'Search teams' }).fill('T1')
  const t1 = grid.getByRole('button', { name: /^T1\b/ }).first()
  await expect(t1).toHaveAttribute('aria-disabled', 'true')
  await expect(t1).toContainText(/No games for T1 in Season 2026/)
})

test('surfaced fields: Economy shows raw CS per minute, Start pick bars name who plays it with x/n', async ({
  page,
}) => {
  await open(page, `/economy?${q}&window=all`)
  await expect(page.getByRole('columnheader', { name: 'Raw' })).toBeVisible()
  await open(page, `/?${q}&window=all`)
  await page.getByText(/^More on their draft/).click()
  const card = page
    .locator('div')
    .filter({ has: page.getByRole('heading', { name: 'Which champions do they lean on?' }) })
    .last()
  await expect(card.locator('.text-caption .xn').first()).toHaveText(/^\d+\/\d+$/)
})

test('Start: the Fearless table lives on the Draft board only, and "More on their draft" is a rule, not a box around cards', async ({
  page,
}) => {
  await open(page, `/?${q}&window=all`)
  await page.getByText(/^More on their draft/).click()
  await expect(page.getByRole('heading', { name: /Fearless/ })).toHaveCount(0)
  const more = page.locator('main details').filter({ hasText: /^More on their draft/ })
  expect(await more.evaluate((d) => getComputedStyle(d).borderLeftWidth)).toBe('0px')
})

test('Start: every "What we\'re sure of" card carries 30% or more of 10 or more games', async ({
  page,
}) => {
  for (const team of [APP.team, APP.opponent]) {
    await open(page, `/?team=${team}`)
    for (const text of await page.locator('[data-attn=sure-card]').allInnerTexts()) {
      const [, p, , n] = text.match(/(\d+)% (\d+)\/(\d+) games/) ?? []
      expect(Number(p)).toBeGreaterThanOrEqual(30)
      expect(Number(n)).toBeGreaterThanOrEqual(10)
    }
  }
})

test('opponent filter: a team never met in the window is greyed with its reason', async ({
  page,
}) => {
  const f = await (await page.request.get(`/api/teams/${APP.team}/filters?window=all`)).json()
  const met = new Set(
    (f.opponents as { team: string; played: number }[])
      .filter((o) => o.played > 0)
      .map((o) => o.team),
  )
  const teams = (await (await page.request.get('/api/teams')).json()) as {
    slug: string
    name: string
  }[]
  const never = teams.find((t) => t.slug !== APP.team && !met.has(t.slug))!
  await open(page, `/?${q}&window=all`)
  await (await openFilters(page)).getByRole('button', { name: /^Opponent/ }).click()
  await page.getByRole('combobox', { name: 'Search opponent' }).fill(never.name)
  const option = page.getByRole('option', { name: new RegExp(never.name) }).first()
  await expect(option).toHaveAttribute('aria-disabled', 'true')
  await expect(option).toContainText(/Under 2 meetings in All games/)
})

test('Jungle names the season it reads instead of offering a window it ignores', async ({
  page,
}) => {
  await open(page, `/jungle?${q}&window=last-10`)
  await expect(page.getByRole('button', { name: /^Filters/ })).toHaveCount(0)
  await expect(page.locator('main')).toContainText(/Season \d{4}, \d+ games/)
  await expect(page.locator('main')).toContainText('the window filter does not apply here')
})

test('Vision: the When chips, the map note and the map captions count the same control-ward total', async ({
  page,
}) => {
  await open(page, `${APP.mapPage}?${q}&window=all`)
  const whole = await page
    .getByRole('group', { name: 'When in the game' })
    .getByRole('button', { name: /^Whole game/ })
    .innerText()
  const total = whole.match(/\d+\/(\d+)/)![1]
  await expect(page.locator('main')).toContainText(
    new RegExp(`\\d+ of their ${total} control wards in \\d+ games fall`),
  )
  await expect(
    page.getByText(new RegExp(`^\\d+ of ${total} control wards drawn`)).first(),
  ).toBeVisible()
  // each area is named once in the busiest-cells list
  const areas = (
    await page
      .getByRole('heading', { name: 'Where exactly?' })
      .locator('..')
      .locator('tbody tr td:first-child:not(:has(.sr-only))')
      .allInnerTexts()
  ).filter(Boolean)
  expect(new Set(areas).size).toBe(areas.length)
})

test('Vision: the Control wards view says ward spots are estimated', async ({ page }) => {
  await open(page, `${APP.mapPage}?${q}&window=all`)
  const note = page.getByText(/Ward spots are estimated\./)
  await expect(note).toBeVisible()
  await page.getByRole('button', { name: 'Kills', exact: true }).click()
  await expect(page.locator('main')).toContainText(/kills in \d+ games/)
  await expect(note).toHaveCount(0)
})

test('light theme: a banned champion stays at full opacity, marked by a corner badge', async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem('theme', 'light'))
  await open(page, `/?${q}&window=all`)
  const img = page.locator('main [title$=" banned"] img').first()
  await expect(img).toBeVisible()
  expect(await img.evaluate((e) => getComputedStyle(e).opacity)).toBe('1')
})

test('Match report: one window everywhere, no false "no games" line, a raw window slug printed as its name', async ({
  page,
}) => {
  await open(page, `/report?team=fuego&opponent=${APP.team}`)
  await expect(page.locator('.paper')).toBeVisible()
  await expect(page.locator('main')).not.toContainText(/no games in the selected window/)
  const sub = await page
    .locator('h1')
    .first()
    .locator('xpath=../following-sibling::p[1]')
    .innerText()
  const fact = await page
    .locator('.rp-facts div')
    .filter({ hasText: 'Window' })
    .locator('dd')
    .innerText()
  expect(sub).toContain(fact)
  const f = await (await page.request.get(`/api/teams/${APP.team}/filters?window=all`)).json()
  const event = (f.windows as { value: string; kind: string }[]).find(
    (w) => w.kind === 'event',
  )!.value
  await open(page, `/report?${q}&opponent=${APP.opponent}&window=${event}`)
  await expect(
    page.locator('.rp-facts div').filter({ hasText: 'Window' }).locator('dd'),
  ).not.toHaveText(event)
})

test('Match report: every printed heading has something under it', async ({ page }) => {
  for (const team of ['fuego', APP.team]) {
    await open(page, `/report?team=${team}&opponent=${team === APP.team ? APP.opponent : APP.team}`)
    for (const row of await page.locator('.rp-rows > *').all())
      expect(await row.locator('.rp-tile').count()).toBeGreaterThan(0)
  }
})

test('Players: a lane answers popover asks the API and shows x/n', async ({ page }) => {
  const errors = watch(page)
  await open(page, `/players?${q}`)
  const asked = page.waitForRequest((r) => r.url().includes('/lane-counters'))
  const popover = page
    .locator('details', { has: page.locator('summary', { hasText: / answers$/ }) })
    .first()
  await popover.locator('summary').click()
  await asked
  await expect(popover).toContainText(/\d+% \d+\/\d+/)
  expect(errors).toEqual([])
})

test('Players: flags come from /api/players, and Russia and Belarus never show', async ({
  page,
}) => {
  const lineup = await (await page.request.get(`/api/teams/${APP.team}/players?window=all`)).json()
  const [ru, by, cl] = (lineup.players as { name: string }[]).map((p) => p.name)
  await page.route('**/api/players', async (route) => {
    const res = await route.fetch()
    const body = await res.json()
    body.players[ru.toLowerCase()] = { country: 'ru', region: 'Europe' }
    body.players[by.toLowerCase()] = { country: 'by', region: 'Europe' }
    body.players[cl.toLowerCase()] = { country: 'cl', region: 'Latin America' }
    await route.fulfill({ response: res, json: body })
  })
  await open(page, `/players?${q}&window=all`)
  const row = (name: string) => page.locator('main tbody tr').filter({ hasText: name })
  await expect(row(cl).locator('img[src="/flags/cl.svg"]')).toBeVisible()
  await expect(page.locator('img[src$="/ru.svg"], img[src$="/by.svg"]')).toHaveCount(0)
  for (const name of [ru, by]) await expect(row(name).locator('img[src^="/flags/"]')).toHaveCount(0)
})

test('Objectives: the control wards share is x/n wards and at most 100%', async ({ page }) => {
  await open(page, `/objectives?${q}`)
  const share = page.locator('main li', { hasText: 'Control wards past the halfway line' }).first()
  await expect(share).toContainText(/\d+% \d+\/\d+ wards/)
  await share.scrollIntoViewIfNeeded()
  const [, pct, x, n] = (await share.innerText()).match(/(\d+)% (\d+)\/(\d+) wards/)!
  expect(Number(pct)).toBeLessThanOrEqual(100)
  expect(Number(x)).toBeLessThanOrEqual(Number(n))
})
