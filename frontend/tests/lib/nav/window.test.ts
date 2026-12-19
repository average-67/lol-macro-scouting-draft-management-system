import { describe, expect, it } from 'vitest'
import type { Filters } from '@/api/generated'
import { rangeKey, splitWindow, windowLabel } from '@/lib/nav/window'

const filters: Filters = {
  events: [{ value: 'Mid-Season Invitational' }] as never,
  patches: [],
  seasons: [],
  scope: { window: 'all', played: 0 },
  windows: [],
}

describe('windowLabel', () => {
  it('keeps existing labels', () => {
    expect(windowLabel('all')).toBe('All games')
    expect(windowLabel('2026')).toBe('Season 2026')
    expect(windowLabel('patches-16.14-16.16')).toBe('Patches 16.14–16.16')
    expect(windowLabel('patches-16.17-16.17')).toBe('Patch 16.17')
    expect(windowLabel('mid-season-invitational', filters)).toBe('Mid-Season Invitational')
    expect(windowLabel('unknown-event', filters)).toBe('unknown-event')
  })

  it('labels season patch ranges and single patches', () => {
    expect(windowLabel('2026~patches-16.14-16.16')).toBe('Season 2026, Patches 16.14–16.16')
    expect(windowLabel('2026~patches-16.17-16.17')).toBe('Season 2026, Patch 16.17')
  })

  it('labels event patch ranges using the event name or slug', () => {
    expect(windowLabel('mid-season-invitational~patches-16.14-16.16', filters)).toBe(
      'Mid-Season Invitational, Patches 16.14–16.16',
    )
    expect(windowLabel('unknown-event~patches-16.14-16.16', filters)).toBe(
      'unknown-event, Patches 16.14–16.16',
    )
  })

  it('labels recent-game windows', () => {
    expect(windowLabel('last-10')).toBe('Last 10 games')
  })

  it('does not throw on an empty window', () => {
    expect(windowLabel('')).toBe('')
  })
})

describe('splitWindow and rangeKey', () => {
  it('splits a window into its scope and patch range', () => {
    expect(splitWindow('2026~patches-16.2-16.4')).toEqual({
      scope: '2026',
      from: '16.2',
      to: '16.4',
    })
    expect(splitWindow('patches-16.17-16.17')).toEqual({ scope: 'all', from: '16.17', to: '16.17' })
    expect(splitWindow('2026')).toEqual({ scope: '2026', from: undefined, to: undefined })
    expect(splitWindow('last-10')).toEqual({ scope: 'last-10', from: undefined, to: undefined })
  })

  it('builds the key back, with no scope for all games', () => {
    expect(rangeKey('all', '16.2', '16.4')).toBe('patches-16.2-16.4')
    expect(rangeKey('msi', '16.2', '16.4')).toBe('msi~patches-16.2-16.4')
    const { scope, from, to } = splitWindow('2026~patches-16.2-16.4')
    expect(rangeKey(scope, from!, to!)).toBe('2026~patches-16.2-16.4')
  })
})
