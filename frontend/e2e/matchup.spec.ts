import { test, expect } from './fixtures'
import { smoke, desktopDark } from './smoke'
import { APP } from './app'

desktopDark()

test('loads for Cloud9 and offers the other teams', async ({ page }) => {
  const errors = await smoke(page, `${APP.teamPath}/matchup`, 'Head to head')
  await expect(
    page
      .getByRole('region', { name: 'Choose the other team' })
      .getByRole('link', { name: /Cloud9/ }),
  ).toHaveCount(0)
  await expect(
    page
      .getByRole('region', { name: 'Choose the other team' })
      .getByRole('link', { name: /Team Liquid/ }),
  ).toBeVisible()
  expect(errors).toEqual([])
})

test('picking a team opens the comparison and the URL', async ({ page }) => {
  const errors = await smoke(page, `${APP.teamPath}/matchup`, 'Head to head')
  await page
    .getByRole('region', { name: 'Choose the other team' })
    .getByRole('link', { name: /Team Liquid/ })
    .click()
  await expect(page).toHaveURL(/vs=team-liquid/)
  await expect(page.getByText('Past meetings').first()).toBeVisible()
  await expect(page.getByRole('link', { name: 'Change the opponent: Team Liquid' })).toContainText(
    /\d+ games met/,
  )
  expect(errors).toEqual([])
})
