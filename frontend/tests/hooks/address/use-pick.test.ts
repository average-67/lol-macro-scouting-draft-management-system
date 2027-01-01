import { renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { usePick } from '@/hooks/address/use-pick'

const state = vi.hoisted(() => ({ search: {} as Record<string, unknown>, navigate: vi.fn() }))
vi.mock('@tanstack/react-router', () => ({
  useSearch: () => state.search,
  useNavigate: () => state.navigate,
}))

beforeEach(() => state.navigate.mockClear())

describe('usePick', () => {
  it('sets a pick and keeps the other keys', () => {
    state.search = { window: 'split', vs: 'lyon', side: 'blue' }
    const { result } = renderHook(() => usePick())
    expect(result.current.pick).toBeUndefined()
    result.current.toggle('Ahri')
    expect(state.navigate).toHaveBeenCalledWith({
      to: '.',
      replace: true,
      search: { window: 'split', vs: 'lyon', side: 'blue', pick: 'Ahri' },
    })
  })

  it('clears the pick only', () => {
    state.search = { window: 'split', pick: 'Ahri' }
    const { result } = renderHook(() => usePick())
    expect(result.current.pick).toBe('Ahri')
    result.current.toggle('Ahri')
    expect(state.navigate.mock.calls[0][0].search).toEqual({ window: 'split', pick: undefined })
  })
})
