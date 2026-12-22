import { expect, test } from './fixtures'
import { APP } from './app'
import { percentsWithoutSample } from './helpers'
import { smoke, desktopDark } from './smoke'

desktopDark()

test('loads', async ({ page }) => {
  const errors = await smoke(page, '/accuracy', 'Accuracy')
  for (const name of ['Draft', 'Head to head', 'Shown as a record'])
    await expect(page.getByRole('heading', { level: 2, name })).toBeVisible()
  await expect(page.getByText(/\d+ of \d+ calls did better than a guess/).first()).toBeVisible()
  expect(errors).toEqual([])
  expect(await percentsWithoutSample(page, APP.percentAllowlist)).toEqual([])
})
