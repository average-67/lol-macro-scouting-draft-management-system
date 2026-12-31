import { cleanup, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { SidebarContext } from '@/components/app/sidebar/sidebar-context'

const state = vi.hoisted(() => ({ search: {} as Record<string, unknown> }))

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children: ReactNode }) => <a href="/">{children}</a>,
  useLocation: () => undefined,
  useMatches: () => [],
}))
vi.mock('@/hooks/data/use-teams', () => ({
  usePageSearch: () => state.search,
  useTeamList: () => ({ options: [{ slug: 'g2', name: 'G2', tag: 'G2' }] }),
}))
vi.mock('@/api/generated', () => ({
  useFilterValues: () => ({ data: { status: 200, data: { opponents: [] } } }),
}))
vi.mock('@/components/teams/team-badge', () => ({ TeamBadge: () => null }))
vi.mock('@/components/ui/sidebar', () => ({
  SidebarGroup: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}))

afterEach(cleanup)

it.each([
  [undefined, 'Not met yet'],
  ['all', 'Not met yet'],
  ['2026', 'No games met'],
])('window %s: %s', (window, text) => {
  state.search = { window, vs: 'g2' }
  render(<SidebarContext team="c9" />)
  expect(screen.getByText(text)).toBeTruthy()
})
