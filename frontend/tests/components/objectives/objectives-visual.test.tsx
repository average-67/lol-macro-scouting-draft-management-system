import type { ObjectivesOut } from '@/api/generated'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { clearMarks } from '@/components/objectives/clear-marks'
import { EarlyLanes } from '@/components/objectives/early-lanes'
import { axisEnd, type EarlyMark, macroLines } from '@/components/objectives/objective-data'

const m = (label: string, seconds: number, total: number, league: number | null): EarlyMark => ({
  label,
  seconds,
  league,
  sample: { count: 3, total },
})

describe('objectives visuals', () => {
  it('axisEnd stays 15 minutes, grows in 5-minute steps', () => {
    expect(axisEnd([m('a', 500, 10, 600)])).toBe(900)
    expect(axisEnd([m('a', 500, 10, 1000)])).toBe(1200)
  })
  it('EarlyLanes gives each lane its x of n and the league clock', () => {
    render(<EarlyLanes marks={[m('First dragon', 372, 12, 400)]} />)
    expect(screen.getByLabelText(/First dragon: 6:12, 3 of 12 games, league 6:40/)).toBeTruthy()
  })
  it('clearMarks drops champions without a clock', () => {
    const r = clearMarks([
      { champion: 'Vi', games: 9, median_s: 190 },
      { champion: 'Ivern', games: 1, median_s: null },
    ])
    expect(r.map((x) => x.label)).toEqual(['Vi'])
  })
})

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
