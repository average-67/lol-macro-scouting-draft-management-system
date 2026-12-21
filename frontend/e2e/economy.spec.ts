import { test, expect } from './fixtures'
import { open, openFilters, watch } from './helpers'
import { smoke, useDesktopDark } from './smoke'
import { APP } from './app'

useDesktopDark()

test('loads for Cloud9', async ({ page }) => {
  const errors = await smoke(page, `${APP.teamPath}/economy`, 'Economy')
  await expect(page.getByRole('heading', { level: 2, name: 'Which lane wins gold?' })).toBeVisible()
  expect(errors).toEqual([])
})

test('the side filter updates the active filters', async ({ page }) => {
  const errors = watch(page)
  await open(page, `${APP.teamPath}/economy`)
  await (await openFilters(page)).getByRole('button', { name: /^Blue/ }).click()
  await expect(page).toHaveURL(/side=blue/)
  await expect(page.getByRole('list', { name: 'Active filters' })).toContainText('Blue')
  expect(errors).toEqual([])
})
