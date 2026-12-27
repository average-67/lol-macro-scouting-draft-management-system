import { test, expect } from './fixtures'
import { open, watch } from './helpers'
import { smoke, desktopDark } from './smoke'
import { APP } from './app'

desktopDark()

test('loads for Cloud9', async ({ page }) => {
  const errors = await smoke(page, `${APP.teamPath}/objectives`, 'Objectives')
  expect(errors).toEqual([])
})

test('the side filter updates the active filters', async ({ page }) => {
  const errors = watch(page)
  await open(page, `${APP.teamPath}/objectives`)
  const blue = page
    .getByRole('list', { name: 'Active filters' })
    .getByRole('button', { name: 'Blue' })
  await blue.click()
  await expect(page).toHaveURL(/side=blue/)
  await expect(blue).toHaveAttribute('data-state', 'on')
  expect(errors).toEqual([])
})
