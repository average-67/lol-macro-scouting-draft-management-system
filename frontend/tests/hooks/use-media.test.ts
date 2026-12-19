import { act, renderHook } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { useMedia } from '@/hooks/use-media'

afterEach(() => vi.unstubAllGlobals())

it('reads the media query and follows its changes', () => {
  const listeners = new Set<() => void>()
  let matches = false
  vi.stubGlobal('matchMedia', () => ({
    get matches() {
      return matches
    },
    addEventListener: (_: string, l: () => void) => listeners.add(l),
    removeEventListener: (_: string, l: () => void) => listeners.delete(l),
  }))
  const { result, unmount } = renderHook(() => useMedia('(min-width: 768px)'))
  expect(result.current).toBe(false)
  matches = true
  act(() => listeners.forEach((l) => l()))
  expect(result.current).toBe(true)
  unmount()
  expect(listeners.size).toBe(0)
})
