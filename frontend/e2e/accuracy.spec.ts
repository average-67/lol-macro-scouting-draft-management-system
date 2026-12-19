import { expect, test } from './fixtures'
import { VIEWPORTS, open } from './helpers'

test('Accuracy: "How often the real action was in our five" shows each list with x/n, and the step chart gives x/n on hover', async ({
  page,
}) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, '/accuracy')
  const heading = page.getByRole('heading', { name: 'How often the real action was in our five' })
  const card = page.locator('section').filter({ has: heading })
  await card.scrollIntoViewIfNeeded()
  await expect(heading).toBeVisible()
  for (const list of [
    'Bans, first phase',
    'Picks, first phase',
    'Bans, second phase',
    'Picks, second phase',
  ])
    await expect(card.getByRole('listitem').filter({ hasText: list })).toContainText(
      /\d+% \d+\/\d+ steps/,
    )
  const chart = page.getByRole('img', { name: /at each of the 20 draft steps/ })
  await chart.scrollIntoViewIfNeeded()
  const bars = chart.locator('.recharts-bar-rectangle')
  await expect(bars).toHaveCount(20)
  await bars.first().hover()
  await expect(chart.locator('.recharts-tooltip-wrapper')).toContainText(
    /Step 1 \(ban\): \d+% \d+\/\d+ steps/,
  )
})
