import { render } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { TeamBadge } from '@/components/teams/team-badge'

vi.mock('@/api/generated', () => ({
  useTeams: () => ({
    data: { status: 200, data: [{ slug: 'cloud9', logo: '/logos/cloud9.png' }, { slug: 'lyon' }] },
  }),
}))

it('shows the logo of a team that has one, else its tag', () => {
  const { container, rerender } = render(<TeamBadge slug="cloud9" tag="C9" />)
  expect(container.querySelector('img')?.getAttribute('src')).toBe('/logos/cloud9.png')
  rerender(<TeamBadge slug="lyon" tag="LYON" />)
  expect(container.querySelector('img')).toBeNull()
  expect(container.textContent).toBe('LYON')
})
