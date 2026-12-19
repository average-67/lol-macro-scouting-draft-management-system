import { afterEach, expect, it, vi } from 'vitest'
import { getSavedTeam, saveTeam } from '@/lib/teams/saved-team'

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
})

it('keeps the last team under the team key', () => {
  expect(getSavedTeam()).toBeNull()
  saveTeam('cloud9-kia')
  expect(localStorage.getItem('team')).toBe('cloud9-kia')
  expect(getSavedTeam()).toBe('cloud9-kia')
})

it('reads no team and saves nothing when storage is blocked', () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('blocked')
  })
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('blocked')
  })
  expect(getSavedTeam()).toBeNull()
  expect(() => saveTeam('lyon')).not.toThrow()
})
