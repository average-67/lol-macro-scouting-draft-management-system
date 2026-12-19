import { expect, test } from './fixtures'
import { APP } from './app'
import { open, watch } from './helpers'

const main = (p: import('@playwright/test').Page) => p.locator('main')
const sheetCalls = (page: import('@playwright/test').Page) => {
  const sheets: string[] = []
  page.on('request', (r) => /\/sheet(\?|$)/.test(r.url()) && sheets.push(r.url()))
  return sheets
}

test('an empty ?window= does not crash a page', async ({ page }) => {
  const errors = watch(page)
  await open(page, `${APP.anyPage}?window=`)
  await expect(page.locator('h1')).toHaveText('Players')
  expect(errors).toEqual([])
})

for (const path of [
  '',
  '/draft',
  '/players',
  '/objectives',
  '/maps',
  '/economy',
  '/matchup?vs=lyon',
  '/report?vs=lyon',
]) {
  test(`${path || '/'} has the filter bar`, async ({ page }) => {
    await open(page, `${APP.teamPath}${path}`)
    await expect(page.getByRole('button', { name: /^Filters \d/ })).toBeVisible()
  })
}

test('head to head: going back to no team renders nothing stale', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('my-team', 'none'))
  await open(page, `${APP.teamPath}/matchup`)
  await main(page).getByRole('button', { name: 'Pick your team' }).click()
  const list = page.getByRole('dialog', { name: 'Which team are you?' })
  await list.getByRole('textbox', { name: 'Search teams' }).fill('LYON')
  await list.getByRole('button', { name: /LYON/ }).first().click()
  await expect(main(page)).toContainText(/What will Cloud9 Kia ban first\?/)
  await page.evaluate(() => {
    const w = window as unknown as { seen: string[] }
    w.seen = []
    new MutationObserver(() =>
      w.seen.push(document.querySelector('main')?.textContent ?? ''),
    ).observe(document.body, { subtree: true, childList: true, characterData: true })
  })
  await page.goBack()
  await page.waitForTimeout(500)
  const seen = await page.evaluate(() => (window as unknown as { seen: string[] }).seen)
  expect(seen.some((t) => t.includes('Head to head sets the two teams side by side'))).toBe(true)
  expect(seen.filter((t) => t.includes('undefined'))).toEqual([])
  await expect(page).toHaveURL((u) => u.searchParams.get('vs') === 'lyon')
})

test('match report with no opponent: a remembered team fills vs, and every /sheet call carries an opponent', async ({
  page,
}) => {
  const sheets = sheetCalls(page)
  await page.addInitScript(() => localStorage.setItem('my-team', 'lyon'))
  await open(page, `${APP.teamPath}/report`)
  await expect(page).toHaveURL((u) => u.searchParams.get('vs') === 'lyon')
  await expect(page.locator('.paper')).toBeVisible()
  expect(sheets.length).toBeGreaterThan(0)
  expect(sheets.every((u) => new URL(u).searchParams.get('opponent') === 'lyon')).toBe(true)
})

test('match report with no opponent and your team not in the data: /sheet asks with a team they met, and the draft with no opponent applies', async ({
  page,
}) => {
  const sheets = sheetCalls(page)
  const draft = { text: { 'tendencies/title': 'Draft with no opponent' } }
  await page.addInitScript(
    ([key, value]) => {
      localStorage.setItem('my-team', 'none')
      if (!localStorage.getItem(key)) localStorage.setItem(key, value)
    },
    [`report-draft:lol:${APP.team}:none:default`, JSON.stringify(draft)],
  )
  const filters = page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname === `/api/teams/${APP.team}/filters` &&
      !new URL(r.url()).search &&
      r.status() === 200,
  )
  await open(page, `${APP.teamPath}/report`)
  const stand = (await (await filters).json()).opponents[0].team
  await expect(page).toHaveURL((u) => !u.searchParams.has('vs'))
  await expect(page.locator('.paper')).toBeVisible()
  await expect(page.getByText('Draft with no opponent').first()).toBeVisible()
  expect(sheets.length).toBeGreaterThan(0)
  expect(sheets.every((u) => new URL(u).searchParams.get('opponent') === stand)).toBe(true)
})
