import { describe, expect, it } from 'vitest'
import { capitalise, clock, markerText } from '@/lib/text/format'

describe('clock', () => {
  it('prints game seconds as m:ss', () => {
    expect(clock(0)).toBe('0:00')
    expect(clock(65)).toBe('1:05')
    expect(clock(1500)).toBe('25:00')
  })

  it('rounds before it splits minutes and seconds', () => {
    expect(clock(659.5)).toBe('11:00')
    expect(clock(59.6)).toBe('1:00')
    expect(clock(65.4)).toBe('1:05')
  })

  it('dashes a time the API does not have', () => {
    expect(clock(null)).toBe('—')
    expect(clock(undefined)).toBe('—')
  })
})

describe('capitalise', () => {
  it('raises the first letter', () => {
    expect(capitalise('jungle')).toBe('Jungle')
    expect(capitalise('Azir')).toBe('Azir')
    expect(capitalise('')).toBe('')
  })
})

describe('markerText', () => {
  it('reads patch and roster changes', () => {
    expect(markerText({ kind: 'patch', date_key: '2026-04-02', value: '26.3' })).toBe(
      'patch 26.3 from 2026-04-02',
    )
    expect(markerText({ kind: 'roster', date_key: '2026-04-02', value: 'Zven' })).toBe('new: Zven')
  })
})
