import { test, expect } from './fixtures'
import { open, setTheme } from './helpers'
import { smoke, useDesktopDark } from './smoke'

useDesktopDark()

test('teams list loads with Cloud9 first', async ({ page }) => {
  const errors = await smoke(page, '/teams', 'Choose the team to scout')
  await expect(page.getByRole('button', { name: /^Cloud9 \d+ games/ })).toBeVisible()
  await expect(
    page
      .getByRole('main')
      .getByRole('button')
      .filter({ hasText: /games, Season/ })
      .first(),
  ).toContainText('Cloud9')
  expect(errors).toEqual([])
})

test('search filters the team list', async ({ page }) => {
  await open(page, '/teams')
  await page.getByRole('textbox', { name: 'Search teams' }).fill('Liquid')
  await expect(page.getByRole('button', { name: /Team Liquid/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Cloud9 \d+ games/ })).toHaveCount(0)
})

test('a team card opens Start', async ({ page }) => {
  await open(page, '/teams')
  await page.getByRole('button', { name: /^Cloud9 \d+ games/ }).click()
  await expect(page).toHaveURL(/\/teams\/cloud9$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Scouting Cloud9' })).toBeVisible()
})

test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 844 } })
  test.beforeEach(async ({ page }) => {
    await setTheme(page, 'dark')
  })

  test('teams list fits 390 px', async ({ page }) => {
    const errors = await smoke(page, '/teams', 'Choose the team to scout')
    await expect(page.getByRole('button', { name: /^Cloud9 \d+ games/ })).toBeVisible()
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true)
    expect(errors).toEqual([])
  })
})
