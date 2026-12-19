import { expect, test } from './fixtures'
import { APP } from './app'
import { VIEWPORTS, open, seriousAxe, setTheme } from './helpers'

/** Shared by both apps: byte-identical. One team dialog for the whole app, the Start layout, the no-opponent empty state. */

const q = `team=${APP.team}`

test('Start has no inline team grid; Change team opens the one dialog and a pick switches the team', async ({
  page,
}) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, APP.teamPath)
  await expect(page.getByRole('main').getByRole('textbox', { name: 'Search teams' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Change team' }).click()
  const dialog = page.getByRole('dialog', { name: 'Who are you preparing for?' })
  await expect(dialog).toBeVisible()
  await dialog.getByRole('textbox', { name: 'Search teams' }).fill('a')
  const cards = dialog.getByRole('button').filter({ hasText: /\d+ (games|maps)/ })
  await cards.nth(1).click()
  await expect(dialog).toBeHidden()
  await expect(page).toHaveURL(
    (u) => /^\/teams\/[^/]+$/.test(u.pathname) && u.pathname !== APP.teamPath,
  )
})

test('the sidebar team card opens the same dialog', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, APP.teamPath)
  await page
    .locator('aside')
    .getByRole('button', { name: new RegExp(`^${APP.team.slice(0, 2)}`, 'i') })
    .first()
    .click()
  await expect(page.getByRole('dialog', { name: 'Who are you preparing for?' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.setViewportSize({ width: 375, height: 812 })
  await page.getByRole('button', { name: 'Open navigation' }).click()
  await page
    .getByRole('dialog', { name: 'Navigation' })
    .getByRole('button', { name: new RegExp(`^${APP.team.slice(0, 2)}`, 'i') })
    .last()
    .click()
  await expect(page.getByRole('dialog', { name: 'Who are you preparing for?' })).toBeVisible()
})

test('the dialog has no serious accessibility issue', async ({ page }) => {
  await setTheme(page, 'light')
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, APP.teamPath)
  await page.getByRole('button', { name: 'Change team' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  expect(await seriousAxe(page)).toEqual([])
})

test('with no team and none saved, / opens the team list', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, '/')
  await expect(page).toHaveURL((u) => u.pathname === '/teams')
  await expect(page.locator('h1').first()).toHaveText('Who are you preparing for?')
  await expect(page.getByRole('main').getByRole('textbox', { name: 'Search teams' })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  for (const [from, , to] of APP.redirects) {
    const want = new URL(to, page.url())
    await page.goto(`${from}?window=all`)
    await expect(page).toHaveURL(
      (u) =>
        u.pathname === want.pathname &&
        [...want.searchParams].every(([k, v]) => u.searchParams.get(k) === v),
    )
  }
})

for (const vp of VIEWPORTS.concat([{ name: '1024', width: 1024, height: 800 }])) {
  test(`Start tiles leave no gaps at ${vp.name}: tiles in a row share one height`, async ({
    page,
  }) => {
    await page.setViewportSize(vp)
    await open(page, `/?${q}`)
    const rows = await page.evaluate(() => {
      const tiles = [...document.querySelectorAll<HTMLElement>('main a.lift')].map((a) =>
        a.getBoundingClientRect(),
      )
      const byTop = new Map<number, number[]>()
      for (const r of tiles)
        byTop.set(Math.round(r.top), [
          ...(byTop.get(Math.round(r.top)) ?? []),
          Math.round(r.height),
        ])
      return [...byTop.values()]
    })
    expect(rows.length).toBeGreaterThan(2)
    for (const heights of rows) expect(new Set(heights).size, `row heights ${heights}`).toBe(1)
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    ).toBeLessThanOrEqual(0)
  })
}

test('Match report without an opponent explains itself and opens the dialog "Which team are you?"', async ({
  page,
}) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `${APP.teamPath}/report`)
  const empty = page.getByRole('region', { name: 'Pick your team' })
  await expect(empty).toContainText('for the desk')
  await empty.getByRole('button', { name: 'Which team are you?' }).click()
  const dialog = page.getByRole('dialog', { name: 'Which team are you?' })
  await expect(dialog).toBeVisible()
  await dialog
    .getByRole('button')
    .filter({ hasText: /\d+ (games|maps)/ })
    .first()
    .click()
  await expect(page).toHaveURL(/vs=/)
  await expect(page.getByRole('region', { name: 'Pick your team' })).toHaveCount(0)
})

test('Head to head without your team asks "Which team are you?" in the same words', async ({
  page,
}) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `/matchup?${q}`)
  const empty = page.getByRole('region', { name: 'Pick your team' })
  await empty.getByRole('button', { name: 'Which team are you?' }).click()
  await expect(page.getByRole('dialog', { name: 'Which team are you?' })).toBeVisible()
})

test('your team is remembered on this device and fills in Match report and Head to head; the head reads "<them> vs <you>"', async ({
  page,
}) => {
  await page.setViewportSize(VIEWPORTS[0])
  await page.addInitScript((t) => localStorage.setItem('my-team', t), APP.opponent)
  for (const path of [`${APP.teamPath}/report`, `${APP.teamPath}/matchup`]) {
    await open(page, path)
    await expect(page).toHaveURL(new RegExp(`vs=${APP.opponent}`))
    await expect(page.locator('h1').first()).toHaveText(/ vs /)
  }
})

test('a pick in the prompt is remembered for the next page', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `${APP.teamPath}/report`)
  await page
    .getByRole('region', { name: 'Pick your team' })
    .getByRole('button', { name: 'Which team are you?' })
    .click()
  await page
    .getByRole('dialog', { name: 'Which team are you?' })
    .getByRole('button')
    .filter({ hasText: /\d+ (games|maps)/ })
    .first()
    .click()
  await expect(page).toHaveURL(/vs=/)
  const picked = new URL(page.url()).searchParams.get('vs')
  await open(page, `${APP.teamPath}/matchup`)
  await expect(page).toHaveURL(new RegExp(`vs=${picked}`))
})

test('your team not in the data: the report says so and still renders without the parts aimed at you', async ({
  page,
}) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `${APP.report.path}?${q}`)
  await page.getByRole('button', { name: 'My team is not in the data' }).click()
  await expect(
    page.getByRole('status').filter({ hasText: 'Your team is not in the data' }),
  ).toBeVisible()
  await expect(page.locator('h1').first()).toHaveText(/ vs your team$/)
  await expect(page.getByRole('button', { name: /^Print/ })).toBeVisible()
  await expect(page.locator('main')).not.toContainText(
    /Banned against them by|Our casts reach|Meetings with you/,
  )
  await open(page, `/matchup?${q}`)
  await expect(
    page.getByRole('status').filter({ hasText: 'Your team is not in the data' }),
  ).toBeVisible()
})
