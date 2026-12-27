import { describe, expect, it } from 'vitest'
import { regionOf } from '@/lib/teams/team-region'

describe('regionOf', () => {
  it('reads the home league first', () => {
    expect(regionOf('LCS', { region: 'Europe' })).toBe('Americas')
    expect(regionOf('LCK', {})).toBe('Korea')
    expect(regionOf('Liga Portuguesa', {})).toBe('EMEA')
    expect(regionOf('NACL', {})).toBe('Americas')
  })
  it('places a team of any other league by where it is from', () => {
    expect(regionOf('Worlds', { country: 'vn', region: 'Southeast Asia' })).toBe('Pacific')
    expect(regionOf('Worlds', { region: 'Middle East' })).toBe('EMEA')
  })
  it('leaves a team with no league region and no place out of every region', () => {
    expect(regionOf('Worlds', {})).toBeUndefined()
  })
})
