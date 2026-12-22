import { test, expect } from './fixtures'
import { smoke, desktopDark } from './smoke'
import { APP } from './app'

desktopDark()

test('loads for Cloud9', async ({ page }) => {
  const errors = await smoke(page, `${APP.teamPath}/items`, 'Items')
  await expect(
    page.getByRole('heading', { level: 2, name: 'When is the first item finished?' }),
  ).toBeVisible()
  await expect(page.getByRole('heading', { level: 3, name: 'First boots' }).first()).toBeVisible()
  expect(errors).toEqual([])
})
