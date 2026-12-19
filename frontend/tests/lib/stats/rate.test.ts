import { describe, expect, it } from 'vitest'
import { type Rate, Unit } from '@/api/generated'
import { confident, live, makeRate, percentText, unitLabel } from '@/lib/stats/rate'

const rate = (x: number, n: number, more: Partial<Rate> = {}) =>
  ({ x, n, unit: 'games', low: null, high: null, thin: false, ...more }) as Rate

describe('confident', () => {
  it('takes 30% or more of 10 or more', () => {
    expect(confident(rate(3, 10))).toBe(true)
    expect(confident(rate(2.9, 10))).toBe(false)
    expect(confident(rate(36, 142))).toBe(false)
  })

  it('refuses small or thin samples', () => {
    expect(confident(rate(4.5, 9))).toBe(false)
    expect(confident(rate(5, 9))).toBe(false)
    expect(confident(rate(5, 10, { thin: true }))).toBe(false)
    expect(confident(undefined)).toBe(false)
  })
})

describe('unitLabel', () => {
  it('words every unit of the contract', () => {
    for (const unit of Object.values(Unit)) expect(unitLabel(unit).trim()).not.toBe('')
  })

  it('spells out joined units instead of printing their key', () => {
    expect(unitLabel('teamgames')).toBe('team games')
    expect(unitLabel('playergames')).toBe('player games')
    expect(unitLabel('chances')).toBe('games when open')
  })
})

describe('Val helpers', () => {
  it('reads a rate as live only when it has chances', () => {
    expect(live(rate(0, 0))).toBe(false)
    expect(live(rate(0, 4))).toBe(true)
    expect(percentText(rate(0, 0))).toBe('–')
    expect(percentText(rate(3, 10))).toBe('30%')
    expect(percentText(rate(1, 3))).toBe('33%')
  })

  it('makes a rate that is thin under 8 and carries no hidden flag', () => {
    expect(makeRate(3, 7, 'games')).toEqual(rate(3, 7, { thin: true }))
    expect(makeRate(3, 8, 'games').thin).toBe(false)
    expect('hidden' in makeRate(1, 2, 'games')).toBe(false)
  })
})
