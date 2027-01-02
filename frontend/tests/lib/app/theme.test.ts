import { afterEach, expect, it, vi } from 'vitest'
import { useTheme } from '@/lib/app/theme'

const settled = () => new Promise((resolve) => setTimeout(resolve))

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
})

it('sets the page theme and keeps it under the theme key', async () => {
  useTheme.getState().setTheme('light')
  expect(document.documentElement.dataset.theme).toBe('light')
  expect(localStorage.getItem('theme')).toBe('light')
  await settled()
  expect(useTheme.getState().theme).toBe('light')
  useTheme.getState().setTheme('dark')
  await settled()
  expect(useTheme.getState().theme).toBe('dark')
})

it('follows a theme set on the page from elsewhere', async () => {
  document.documentElement.dataset.theme = 'light'
  await settled()
  expect(useTheme.getState().theme).toBe('light')
  document.documentElement.dataset.theme = 'dark'
  await settled()
  expect(useTheme.getState().theme).toBe('dark')
})

it('still sets the page theme when storage is blocked', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('blocked')
  })
  expect(() => useTheme.getState().setTheme('light')).not.toThrow()
  expect(document.documentElement.dataset.theme).toBe('light')
})
