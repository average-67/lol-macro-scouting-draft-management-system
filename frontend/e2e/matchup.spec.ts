import { expect, test } from './fixtures'
import { APP } from './app'
import { VIEWPORTS, open } from './helpers'

const path = `${APP.teamPath}/matchup?vs=${APP.opponent}`

test.beforeEach(async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
})

test("Head to head asks both teams' /habits in the matchup's own window", async ({ page }) => {
  let answered = false
  await page.route(`**/api/teams/${APP.team}/matchup*`, async (route) => {
    const res = await route.fetch()
    const body = await res.json()
    answered = true
    await route.fulfill({
      response: res,
      json: { ...body, scope: { ...body.scope, window: '2025' } },
    })
  })
  const asked: string[] = []
  page.on('request', (r) => {
    const u = new URL(r.url())
    const hit = u.pathname.match(/^\/api\/teams\/([^/]+)\/habits$/)
    if (hit)
      asked.push(`${hit[1]} ${u.searchParams.get('window')}${answered ? '' : ' before /matchup'}`)
  })
  await open(page, path)
  await expect(page.getByRole('heading', { name: /open with\?$/ })).toBeVisible()
  await expect
    .poll(() => [...new Set(asked)].sort())
    .toEqual([`${APP.team} 2025`, `${APP.opponent} 2025`].sort())
})

test('a gone champion survives a reload, reaches the preview and can be removed', async ({
  page,
}) => {
  await open(page, path)
  const strip = page
    .locator('main')
    .getByText('Fearless: already gone in this series')
    .locator('..')
  await expect(page.locator('#gone-champions option').first()).toBeAttached()
  await strip.getByLabel('Add a champion that is gone').fill('Ahri')
  await expect(page).toHaveURL(/gone=Ahri/)
  const chip = strip.getByRole('button', { name: /Ahri/ })
  await expect(chip).toBeVisible()
  const preview = page.waitForRequest(
    (r) =>
      new URL(r.url()).pathname === `/api/teams/${APP.team}/forecast` &&
      new URL(r.url()).searchParams.get('gone') === 'Ahri',
  )
  await page.reload()
  await preview
  await expect(chip).toBeVisible()
  await chip.click()
  await expect(page).not.toHaveURL(/gone=/)
  await expect(chip).toHaveCount(0)
})
