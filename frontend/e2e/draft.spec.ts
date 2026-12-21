import { test, expect } from './fixtures'
import { open, openFilters, watch } from './helpers'
import { smoke, useDesktopDark } from './smoke'
import { APP } from './app'

useDesktopDark()

test('loads for Cloud9', async ({ page }) => {
  const errors = await smoke(page, `${APP.teamPath}/draft`, 'Draft board')
  await expect(page.getByRole('button', { name: 'Cloud9' })).toBeVisible()
  expect(errors).toEqual([])
})

test('the patch filter updates the active filters', async ({ page }) => {
  const errors = watch(page)
  await open(page, `${APP.teamPath}/draft`)
  await (await openFilters(page)).getByRole('button', { name: /^All games/ }).click()
  await expect(page).toHaveURL(/window=all/)
  await expect(page.getByRole('list', { name: 'Active filters' }).first()).not.toContainText(
    'Patch: 16.17',
  )
  expect(errors).toEqual([])
})
