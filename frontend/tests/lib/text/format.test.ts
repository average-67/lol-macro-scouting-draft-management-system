import { describe, expect, it } from 'vitest'
import { capitalise, clock, clockLine } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'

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

describe('clockLine', () => {
  it('measures the gap to the league from the clocks as shown', () => {
    expect(clockLine(1663, 1698)).toBe('0:35 earlier than the league (28:18)')
    expect(clockLine(1703.4, 1698)).toBe('0:05 later than the league (28:18)')
    expect(clockLine(1698.2, 1698)).toBe('Same as the league (28:18)')
    expect(clockLine(1663, null)).toBeUndefined()
  })
})

describe('capitalise', () => {
  it('raises the first letter', () => {
    expect(capitalise('jungle')).toBe('Jungle')
    expect(capitalise('Azir')).toBe('Azir')
    expect(capitalise('')).toBe('')
  })
})

describe('unitCount', () => {
  it('is singular for one game', () => {
    expect(unitCount(1)).toBe('1 game')
    expect(unitCount(0)).toBe('0 games')
    expect(unitCount(12)).toBe('12 games')
  })
})
