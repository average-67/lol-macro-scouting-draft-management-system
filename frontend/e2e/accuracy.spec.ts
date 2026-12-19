import type { ReferenceOut } from '../src/api/generated'
import { expect, test } from './fixtures'
import { VIEWPORTS, open } from './helpers'

test('Accuracy: "How often the real action was in our five" shows each list with x/n, and the step chart gives x/n on hover', async ({
  page,
}) => {
  await page.setViewportSize(VIEWPORTS[0])
  const answer = page.waitForResponse((r) => new URL(r.url()).pathname === '/api/reference')
  await open(page, '/accuracy')
  const ref = (await (await answer).json()) as ReferenceOut
  const latest = Math.max(...ref.evaluation.map((e) => e.season))
  const heading = page.getByRole('heading', { name: 'How often the real action was in our five' })
  const card = page.locator('section').filter({ has: heading })
  await card.scrollIntoViewIfNeeded()
  await expect(heading).toBeVisible()
  for (const [list, kind, phase] of [
    ['Bans, first phase', 'ban_in_list', 1],
    ['Picks, first phase', 'pick_in_list', 1],
    ['Bans, second phase', 'ban_in_list', 2],
    ['Picks, second phase', 'pick_in_list', 2],
  ] as const) {
    const hit = ref.evaluation.find(
      (e) =>
        e.season === latest &&
        e.key === 'draft_lists' &&
        e.kind === kind &&
        e.phase === phase &&
        e.lists === 'all' &&
        e.shown === 5,
    )!.hit
    await expect(card.getByRole('listitem').filter({ hasText: list })).toContainText(
      new RegExp(`\\d+% ${hit.x}/${hit.n} steps`),
    )
  }
  const chart = page.getByRole('img', { name: /at each of the 20 draft steps/ })
  await chart.scrollIntoViewIfNeeded()
  const bars = chart.locator('.recharts-bar-rectangle')
  await expect(bars).toHaveCount(20)
  for (const [i, kind] of [
    [0, 'ban'],
    [19, 'pick'],
  ] as const) {
    const { step, hit } = ref.by_step[i]
    await bars.nth(i).hover()
    await expect(chart.locator('.recharts-tooltip-wrapper')).toContainText(
      new RegExp(`Step ${step} \\(${kind}\\): \\d+% ${hit.x}/${hit.n} steps`),
    )
  }
})
