import { describe, expect, it } from 'vitest'
import { capitalise, clock, detailNote } from '@/lib/text/format'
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

describe('detailNote', () => {
  it('says how many games have in-game detail, only when some lack it', () => {
    expect(detailNote(142, 174)).toBe(
      '142 of 174 games have in-game detail; every figure below counts those.',
    )
    expect(detailNote(174, 174)).toBeUndefined()
  })
})
