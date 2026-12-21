import { test, expect } from './fixtures'
import { open } from './helpers'
import { noOverflow, smoke, useDesktopDark, usePhoneDark } from './smoke'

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
  usePhoneDark()

  test('teams list fits 390 px', async ({ page }) => {
    const errors = await smoke(page, '/teams', 'Choose the team to scout')
    await expect(page.getByRole('button', { name: /^Cloud9 \d+ games/ })).toBeVisible()
    await noOverflow(page)
    expect(errors).toEqual([])
  })
})
