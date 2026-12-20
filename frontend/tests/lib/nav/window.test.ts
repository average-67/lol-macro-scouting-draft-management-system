import { describe, expect, it } from 'vitest'
import { rangeKey, splitWindow, windowLabel } from '@/lib/nav/window'

describe('windowLabel', () => {
  it('keeps existing labels', () => {
    expect(windowLabel('all')).toBe('All games')
    expect(windowLabel('2026')).toBe('Season 2026')
    expect(windowLabel('patches-16.14-16.16')).toBe('Patches 16.14–16.16')
    expect(windowLabel('patches-16.17-16.17')).toBe('Patch 16.17')
    expect(windowLabel('mid-season-invitational')).toBe('Mid Season Invitational')
    expect(windowLabel('lec-spring-2026')).toBe('LEC Spring 2026')
    expect(windowLabel('unknown-event')).toBe('Unknown Event')
  })

  it('labels season patch ranges and single patches', () => {
    expect(windowLabel('2026~patches-16.14-16.16')).toBe('Season 2026, Patches 16.14–16.16')
    expect(windowLabel('2026~patches-16.17-16.17')).toBe('Season 2026, Patch 16.17')
  })

  it('labels event slugs in words, with the league in capitals', () => {
    expect(windowLabel('mid-season-invitational~patches-16.14-16.16')).toBe(
      'Mid Season Invitational, Patches 16.14–16.16',
    )
    expect(windowLabel('unknown-event~patches-16.14-16.16')).toBe(
      'Unknown Event, Patches 16.14–16.16',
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

describe('windowLabel of an answer window', () => {
  it('names season, event and patches', () => {
    const w = {
      key: 'k',
      kind: 'season_range',
      season: '2026',
      patches: ['16.14', '16.16'],
    } as const
    expect(windowLabel({ ...w, patches: [...w.patches] })).toBe('Season 2026, Patches 16.14–16.16')
    expect(windowLabel({ key: 'lec-spring-2026', kind: 'event', event: 'lec-spring-2026' })).toBe(
      'LEC Spring 2026',
    )
    expect(windowLabel({ key: 'all', kind: 'all' })).toBe('All games')
  })
})
