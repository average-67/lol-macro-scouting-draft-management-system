import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { claimIntro } from '@/lib/app/intro-seen'

const reduce = (matches: boolean) => vi.stubGlobal('matchMedia', () => ({ matches }))

beforeEach(() => sessionStorage.clear())
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('plays the intro once a session', () => {
  reduce(false)
  expect(claimIntro()).toBe(true)
  expect(sessionStorage.getItem('intro-seen')).toBe('1')
  expect(claimIntro()).toBe(false)
})

it('skips the intro with reduced motion and keeps it for later', () => {
  reduce(true)
  expect(claimIntro()).toBe(false)
  expect(sessionStorage.getItem('intro-seen')).toBeNull()
})

it('skips the intro when storage is blocked', () => {
  reduce(false)
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('blocked')
  })
  expect(claimIntro()).toBe(false)
})
