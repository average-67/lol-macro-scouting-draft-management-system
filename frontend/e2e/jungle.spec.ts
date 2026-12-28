import { test, expect } from './fixtures'
import { smoke, desktopDark } from './smoke'
import { APP } from './app'

desktopDark()

test('loads for Cloud9', async ({ page }) => {
  const errors = await smoke(page, `${APP.teamPath}/jungle`, 'Jungle')
  await expect(
    page.getByRole('heading', { level: 2, name: 'Where does the jungler start?' }),
  ).toBeVisible()
  expect(errors).toEqual([])
})
