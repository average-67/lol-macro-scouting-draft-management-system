import { render } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { FearlessStrip } from '@/components/draft/draft-calls'
import { FirstsBySide } from '@/components/objectives/first-sides'
import { BarList, PairBars } from '@/components/shared/bars'
import { IconShares } from '@/components/shared/icon-shares'
import { championShare } from '@/components/start/champion-share'
import { Stat } from '@/components/shared/stat'
import { shareText } from '@/lib/stats/shapes'

vi.mock('@/hooks/use-links', async () => (await import('../links-mock')).links)
vi.mock('@tanstack/react-router', async () => (await import('../links-mock')).router)
vi.mock('@/components/shared/champion-icon', () => ({ ChampionIcon: () => null }))
vi.mock('@/components/filters/page-filters', () => ({ FilterBy: () => null }))
vi.mock('@/hooks/use-teams', async () => (await import('../links-mock')).teams)

it('writes no percentage for fewer than 8 games', () => {
  const one = { count: 1, total: 1 }
  const { container } = render(
    <>
      <Stat label="Won" share={one} league={one} />
      <BarList unit="games" items={[{ key: 'a', label: 'A', share: one, ref: one }]} />
      <PairBars
        names={['Us', 'Them']}
        unit="games"
        items={[{ key: 'a', label: 'A', a: one, b: one }]}
      />
      <FirstsBySide
        firsts={[
          {
            name: 'the first dragon',
            side: { took: one, league: { share: 1, blue: one, red: one } as never },
          },
        ]}
      />
      <IconShares
        label="i"
        items={[championShare({ champion: 'Jax', share: one, league: one, how: 'picked' })]}
      />
      <FearlessStrip rows={[{ champion: 'Jax', team: [one] } as never]} />
    </>,
  )
  const tips = [...container.querySelectorAll<HTMLElement>('[data-tip]')].map((e) => e.dataset.tip)
  expect(tips.length).toBeGreaterThan(0)
  expect(container.textContent + tips.join()).not.toContain('%')
  expect(container.textContent).toContain('1/1 game')
  expect(shareText(one)).toBe('1/1 game')
})
