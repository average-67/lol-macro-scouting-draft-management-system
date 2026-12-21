import { test, expect } from './fixtures'
import { open, openFilters, setTheme, watch } from './helpers'
import { smoke, useDesktopDark } from './smoke'
import { APP } from './app'

useDesktopDark()

test('Start loads for Cloud9', async ({ page }) => {
  const errors = await smoke(page, APP.teamPath, 'Scouting Cloud9')
  await expect(page.getByText('Games won')).toBeVisible()
  expect(errors).toEqual([])
})

test('side filter updates URL and page', async ({ page }) => {
  const errors = watch(page)
  await open(page, APP.teamPath)
  await (await openFilters(page)).getByRole('button', { name: /^Blue/ }).click()
  await expect(page).toHaveURL(/side=blue/)
  await expect(page.getByRole('list', { name: 'Active filters' })).toContainText('Blue')
  expect(errors).toEqual([])
})

test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 844 } })
  test.beforeEach(async ({ page }) => {
    await setTheme(page, 'dark')
  })

  test('Start fits 390 px', async ({ page }) => {
    const errors = await smoke(page, APP.teamPath, 'Scouting Cloud9')
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true)
    expect(errors).toEqual([])
  })
})
