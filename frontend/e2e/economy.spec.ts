import { test, expect } from './fixtures'
import { open, pickBlue, watch } from './helpers'
import { smoke, desktopDark } from './smoke'
import { APP } from './app'

desktopDark()

test('loads for Cloud9', async ({ page }) => {
  const errors = await smoke(page, `${APP.teamPath}/economy`, 'Economy')
  await expect(page.getByRole('heading', { level: 2, name: 'Which lane wins gold?' })).toBeVisible()
  expect(errors).toEqual([])
})

test('the side filter updates the active filters', async ({ page }) => {
  const errors = watch(page)
  await open(page, `${APP.teamPath}/economy`)
  await pickBlue(page)
  expect(errors).toEqual([])
})
