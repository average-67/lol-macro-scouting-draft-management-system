import { expect, test } from './fixtures'
import { APP } from './app'
import { percentsWithoutSample } from './helpers'
import { smoke, desktopDark } from './smoke'

desktopDark()

test('loads', async ({ page }) => {
  const errors = await smoke(page, '/accuracy', 'How sure are we?')
  for (const name of ['Holds up', 'History only', 'Too few games', 'Check a claim'])
    await expect(page.getByRole('heading', { level: 2, name })).toBeVisible()
  await expect(page.getByRole('main')).toContainText(/\d+ of \d+/)
  expect(errors).toEqual([])
})

test('a claim can be checked', async ({ page }) => {
  const errors = await smoke(page, '/accuracy', 'How sure are we?')
  const claim = page.getByRole('heading', { level: 2, name: 'Check a claim' }).locator('..')
  const check = claim.getByRole('button', { name: 'Check', exact: true })
  await expect(check).toBeDisabled()
  await claim.getByRole('combobox', { name: 'Team' }).fill('Cloud9')
  await claim.getByRole('textbox', { name: 'Player' }).fill('Blaber')
  await claim.getByRole('textbox', { name: 'Champion' }).fill('Lee Sin')
  await expect(check).toBeEnabled()
  await check.click()
  await expect(claim).toContainText(/Played in|No games found for that claim/)
  expect(errors).toEqual([])
  expect(await percentsWithoutSample(page, APP.percentAllowlist)).toEqual([])
})
