import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { IconShares } from '@/components/shared/charts/icon-shares'

vi.mock('@tanstack/react-router', async () => (await import('../../../helpers/links-mock')).router)

it('links a picture to its page, keeps its count and greys one under 8 games', () => {
  render(
    <IconShares
      label="Picks"
      items={[
        {
          key: 'Ahri',
          name: 'Ahri',
          icon: null,
          share: { count: 12, total: 20 },
          tip: 'Picked',
          link: { to: '/teams/$team/champions' },
        },
        { key: 'Jax', name: 'Jax', icon: null, share: { count: 2, total: 5 }, tip: 'Picked' },
      ]}
    />,
  )
  expect(screen.getByRole('link', { name: 'Ahri' }).getAttribute('href')).toBe(
    '/teams/$team/champions',
  )
  expect(screen.getByText('12/20')).toBeTruthy()
  const [ahri, jax] = screen.getAllByRole('listitem')
  expect(ahri.className).not.toContain('text-muted-foreground')
  expect(jax.className).toContain('text-muted-foreground')
})
