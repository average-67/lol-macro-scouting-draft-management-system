import { describe, expect, it } from 'vitest'
import { capitalise, clock } from '@/lib/text/format'

describe('clock', () => {
  it('prints game seconds as m:ss', () => {
    expect(clock(0)).toBe('0:00')
    expect(clock(65)).toBe('1:05')
    expect(clock(1500)).toBe('25:00')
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
