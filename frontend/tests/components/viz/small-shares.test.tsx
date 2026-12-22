import { render } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { FearlessStrip } from '@/components/draft/draft-calls'
import { macroLines } from '@/components/objectives/objective-data'
import { FirstsBySide } from '@/components/objectives/first-sides'
import { Kpi } from '@/components/shared/viz'
import { IconTiles } from '@/components/start/icon-tiles'
import { Dumbbell } from '@/components/viz/dumbbell'
import { PairedBars } from '@/components/viz/paired-bars'
import { RankedList } from '@/components/viz/ranked-list'
import { shareText } from '@/lib/stats/count'

vi.mock('@/components/shared/pick-icon', () => ({ PickIcon: () => null }))
vi.mock('@/components/shared/champion-icon', () => ({ ChampionIcon: () => null }))
vi.mock('@/components/filters/page-filters', () => ({ FilterBy: () => null }))
vi.mock('@/hooks/use-history-games', () => ({
  useHistoryGames: () => ({ key: 'k', load: async () => [] }),
}))

it('writes no percentage for fewer than 8 games', () => {
  const one = { count: 1, total: 1 }
  const { container } = render(
    <>
      <Kpi label="Won" rate={one} />
      <RankedList label="r" items={[{ key: 'a', label: 'A', share: one, league: one }]} />
      <PairedBars label="p" rows={[{ key: 'a', label: 'A', with: one, without: one }]} />
      <Dumbbell label="d" rows={[{ key: 'a', label: 'A', team: one, league: one }]} />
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
  const titles = [...container.querySelectorAll('[title]')].map((e) => e.getAttribute('title'))
  expect(container.textContent + titles.join()).not.toContain('%')
  expect(container.textContent).toContain('1 of 1 game')
  expect(shareText(one)).toBe('1 of 1 game')
  const dragons = { dragons: one, league: { count: 50, total: 100 } }
  const [line] = macroLines({ dragon_share: dragons, vision: {}, wards_cleared: {} } as never)
  expect(line.teamText).toBe('1 of 1')
})
