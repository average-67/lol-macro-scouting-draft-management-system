import { expect, test } from './fixtures'
import { smoke, desktopDark } from './smoke'

desktopDark()

for (const [path, heading] of [
  ['/about', 'About'],
  ['/privacy', 'Privacy'],
  ['/terms', 'Terms of service'],
]) {
  test(`${path} loads`, async ({ page }) => {
    const errors = await smoke(page, path, heading)
    if (path === '/about')
      await expect(page.getByRole('link', { name: 'github.com/average-67' })).toBeVisible()
    if (path === '/terms')
      await expect(page.getByRole('main')).toContainText("isn't endorsed by Riot Games")
    expect(errors).toEqual([])
  })
}
