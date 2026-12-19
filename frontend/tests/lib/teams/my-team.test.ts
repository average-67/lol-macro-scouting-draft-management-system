import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { NOT_IN_DATA, rememberMyTeam, useMyTeam } from '@/lib/teams/my-team'

const mine = () => renderHook(() => useMyTeam())
const remember = (slug: string) => act(() => rememberMyTeam(slug))

afterEach(() => {
  vi.restoreAllMocks()
  act(() => rememberMyTeam(''))
})

describe('the remembered team', () => {
  it('reads back what was stored', () => {
    const { result } = mine()
    remember('cloud9')
    expect(result.current).toBe('cloud9')
    remember('')
    expect(result.current).toBeUndefined()
  })

  it('keeps "not in the data" when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    const { result } = mine()
    remember(NOT_IN_DATA)
    expect(result.current).toBe(NOT_IN_DATA)
    remember('')
    expect(result.current).toBeUndefined()
  })
})

describe('the older own-team key', () => {
  it('moves to my-team once at import and never overwrites a team already set', async () => {
    localStorage.setItem('draftbook-own-team', 'lyon')
    vi.resetModules()
    await import('@/lib/teams/my-team')
    expect(localStorage.getItem('my-team')).toBe('lyon')
    expect(localStorage.getItem('draftbook-own-team')).toBeNull()
    localStorage.setItem('draftbook-own-team', 'g2')
    vi.resetModules()
    await import('@/lib/teams/my-team')
    expect(localStorage.getItem('my-team')).toBe('lyon')
    expect(localStorage.getItem('draftbook-own-team')).toBeNull()
  })
})
