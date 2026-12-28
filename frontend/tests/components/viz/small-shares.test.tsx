import { render } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { FearlessStrip } from '@/components/draft/draft-calls'
import { macroLines } from '@/components/objectives/objective-data'
import { FirstsBySide } from '@/components/objectives/first-sides'
import { Kpi } from '@/components/shared/viz'
import { IconTiles } from '@/components/start/icon-tiles'
import { PairedBars } from '@/components/viz/paired-bars'
import { RankedList } from '@/components/viz/ranked-list'
import { shareText } from '@/lib/stats/shapes'

vi.mock('@/components/shared/pick-icon', () => ({ PickIcon: () => null }))
vi.mock('@/components/shared/champion-icon', () => ({ ChampionIcon: () => null }))
vi.mock('@/components/filters/page-filters', () => ({ FilterBy: () => null }))

it('writes no percentage for fewer than 8 games', () => {
  const one = { count: 1, total: 1 }
  const { container } = render(
    <>
      <Kpi label="Won" rate={one} />
      <RankedList label="r" items={[{ key: 'a', label: 'A', share: one, league: one }]} />
      <PairedBars label="p" rows={[{ key: 'a', label: 'A', with: one, without: one }]} />
      <FirstsBySide
        firsts={[
          {
            name: 'the first dragon',
            side: { took: one, league: { share: 1, blue: one, red: one } as never },
          },
        ]}
      />
      <IconTiles label="i" items={[{ champion: 'Jax', share: one, league: one, how: 'picked' }]} />
      <FearlessStrip rows={[{ champion: 'Jax', team: [one] } as never]} />
    </>,
  )
  const tips = [...container.querySelectorAll<HTMLElement>('[data-tip]')].map((e) => e.dataset.tip)
  expect(tips.length).toBeGreaterThan(0)
  expect(container.textContent + tips.join()).not.toContain('%')
  expect(container.textContent).toContain('1/1 game')
  expect(shareText(one)).toBe('1/1 game')
  const dragons = { dragons: one, league: { count: 50, total: 100 } }
  const [line] = macroLines({
    dragon_share: dragons,
    vision: { games: one },
    wards_cleared: {},
  } as never)
  expect(line.teamText).toBe('1/1')
})
