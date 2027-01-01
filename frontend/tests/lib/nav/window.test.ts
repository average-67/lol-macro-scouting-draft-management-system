import { describe, expect, it } from 'vitest'
import { ALL_GAMES, joinWindow, splitWindow, windowLabel } from '@/lib/nav/window'

describe('windowLabel', () => {
  it('keeps existing labels', () => {
    expect(windowLabel('all')).toBe('All games')
    expect(windowLabel('2026')).toBe('Season 2026')
    expect(windowLabel('2025,2026')).toBe('Season 2025, Season 2026')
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

  it('does not throw on an empty window', () => {
    expect(windowLabel('')).toBe('All games')
  })
})

describe('splitWindow and joinWindow', () => {
  it('reads seasons, events and a patch range, and writes them back in one order', () => {
    const key = '2025,2026~patches-16.2-16.4'
    expect(splitWindow(key)).toEqual({
      scopes: ['2025', '2026'],
      from: '16.2',
      to: '16.4',
    })
    expect(joinWindow({ ...splitWindow(key), scopes: ['2026', '2025'] })).toBe(key)
  })

  it('needs no season for a range, and no range for a season', () => {
    expect(splitWindow('patches-16.17-16.17')).toEqual({
      scopes: [],
      from: '16.17',
      to: '16.17',
    })
    expect(joinWindow({ scopes: [], from: '16.2', to: '16.4' })).toBe('patches-16.2-16.4')
    expect(joinWindow({ scopes: ['2026'] })).toBe('2026')
    expect(joinWindow({ scopes: [] })).toBe(ALL_GAMES)
  })
})
