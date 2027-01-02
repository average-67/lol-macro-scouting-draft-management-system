import { afterEach, expect, it, vi } from 'vitest'
import { useTheme } from '@/lib/app/theme'

const settled = () => new Promise((resolve) => setTimeout(resolve))

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
})

it('sets the page theme and keeps it under the theme key', async () => {
  useTheme.getState().setTheme('grey')
  expect(document.documentElement.dataset.theme).toBe('grey')
  expect(localStorage.getItem('theme')).toBe('grey')
  await settled()
  expect(useTheme.getState().theme).toBe('grey')
  useTheme.getState().setTheme('dark')
  await settled()
  expect(useTheme.getState().theme).toBe('dark')
})

it('follows a theme set on the page from elsewhere', async () => {
  document.documentElement.dataset.theme = 'grey'
  await settled()
  expect(useTheme.getState().theme).toBe('grey')
  document.documentElement.dataset.theme = 'dark'
  await settled()
  expect(useTheme.getState().theme).toBe('dark')
})

it('still sets the page theme when storage is blocked', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('blocked')
  })
  expect(() => useTheme.getState().setTheme('grey')).not.toThrow()
  expect(document.documentElement.dataset.theme).toBe('grey')
})
