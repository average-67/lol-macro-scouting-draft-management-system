import { test, expect } from './fixtures'
import { noOverflow, smoke, desktopDark, phoneDark } from './smoke'
import { APP } from './app'

desktopDark()

const path = `${APP.teamPath}/draft?vs=${APP.opponent}`

test('asks for the opponent first', async ({ page }) => {
  const errors = await smoke(page, `${APP.teamPath}/draft`, 'Draft')
  await page
    .getByRole('main')
    .getByRole('button', { name: /Team Liquid/ })
    .click()
  await expect(page).toHaveURL(/vs=team-liquid/)
  await expect(page.getByRole('heading', { name: 'How does Team Liquid draft?' })).toBeVisible()
  expect(errors).toEqual([])
})

test('answers the two questions about the opponent before the board', async ({ page }) => {
  const errors = await smoke(page, path, 'Draft')
  const heads = await page.getByRole('main').getByRole('heading', { level: 2 }).allTextContents()
  const asked = [
    'How does Team Liquid draft?',
    'How does it change from game 1 to 5?',
    'How would a series against Team Liquid go?',
  ]
  expect(heads.slice(0, 3).map((h, i) => h.startsWith(asked[i]))).toEqual(asked.map(() => true))
  const grid = page.getByRole('table', { name: 'Team Liquid by game of the series' })
  await expect(grid.getByRole('columnheader', { name: /^Game 1/ })).toBeVisible()
  await expect(grid.getByText(/^\d+\/\d+$/).first()).toBeVisible()
  expect(errors).toEqual([])
})

test('our ban step shows what happened with a champion banned and open', async ({ page }) => {
  const errors = await smoke(page, path, 'Draft')
  const effect = page.getByRole('region', { name: 'What if we ban it?' })
  const first = effect.getByRole('button').first()
  await expect(first).toContainText(/Banned.*\d+ of \d+.*Open/)
  await first.click()
  await expect(page.getByText('Step 2 of 20, phase 1')).toBeVisible()
  await expect(effect).toHaveCount(0)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByText('Step 1 of 20, phase 1')).toBeVisible()
  expect(errors).toEqual([])
})

test('a ban changes the cards that are there', async ({ page }) => {
  const errors = await smoke(page, path, 'Draft')
  const title = page.getByRole('heading', { name: 'Which comfort picks are left?' })
  const card = await title.elementHandle()
  await page.locator('[data-rec=top]').first().click()
  await expect(page.getByText('Step 2 of 20, phase 1')).toBeVisible()
  expect(await card!.evaluate((n) => n.isConnected)).toBe(true)
  expect(errors).toEqual([])
})

test('replays a past series against our lists', async ({ page }) => {
  const errors = await smoke(page, path, 'Draft')
  const block = page
    .locator('section')
    .filter({ has: page.getByRole('heading', { name: /Would our lists have been right/ }) })
  await expect(block.getByText(/In our list: \d+% \(\d+ of \d+ bans and picks\)/)).toBeVisible()
  const miss = block.getByRole('button', { name: /, not in our list/ }).first()
  await miss.click()
  await expect(miss).toHaveAttribute('aria-pressed', 'true')
  await expect(block.getByText(/They took .+, not in our list/)).toBeVisible()
  expect(errors).toEqual([])
})

test.describe('phone', () => {
  phoneDark()

  test('the Draft page fits 390 px', async ({ page }) => {
    const errors = await smoke(page, path, 'Draft')
    await noOverflow(page)
    expect(errors).toEqual([])
  })
})
