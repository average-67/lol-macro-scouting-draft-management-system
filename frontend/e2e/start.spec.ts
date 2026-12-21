import { test, expect } from './fixtures'
import { open, openFilters, watch } from './helpers'
import { noOverflow, smoke, useDesktopDark, usePhoneDark } from './smoke'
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
  usePhoneDark()

  test('Start fits 390 px', async ({ page }) => {
    const errors = await smoke(page, APP.teamPath, 'Scouting Cloud9')
    await noOverflow(page)
    expect(errors).toEqual([])
  })
})
