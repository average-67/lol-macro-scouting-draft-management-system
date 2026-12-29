import type { ObjectivesOut } from '@/api/generated'
import { expect, it } from 'vitest'
import { macroLines } from '@/components/objectives/objective-data'

it('a measure over too few games is empty, never the league and never 0%', () => {
  const games = { count: 1, total: 1 }
  const lines = macroLines({
    dragon_share: { dragons: { count: 0, total: 0 }, league: { count: 3, total: 6 } },
    vision: { vision_per_min: null, league_vision_per_min: 2.1, games },
    wards_cleared: { wards_cleared_per_min: null, league_wards_cleared_per_min: null, games },
  } as unknown as ObjectivesOut)
  expect(lines.map((l) => [l.team, l.league])).toEqual([
    [null, 0.5],
    [null, 2.1],
    [null, null],
  ])
})
