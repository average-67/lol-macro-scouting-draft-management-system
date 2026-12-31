import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { Turret } from '@/api/generated'
import { Timeline } from '@/components/objectives/timeline'

const url = vi.hoisted(() => ({ search: { show: 'lose' } }))

vi.mock('@tanstack/react-router', async (real) => ({
  ...(await real<object>()),
  useNavigate: () => () => {},
}))
vi.mock('@/hooks/data/use-teams', async (real) => ({
  ...(await real<object>()),
  usePageSearch: () => url.search,
}))

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}

const turret: Turret = {
  turret: 'TOP_OUTER',
  clock_s: 900,
  took: { count: 8, total: 10 },
  lost_clock_s: 1000,
  lost: { count: 5, total: 10 },
  league_clock_s: 950,
  league: { count: 500, total: 1000 },
}

it('opens on the view the address holds', () => {
  render(<Timeline turrets={[turret]} />)
  expect(screen.getByRole('button', { name: 'They lose' }).getAttribute('aria-pressed')).toBe(
    'true',
  )
})
