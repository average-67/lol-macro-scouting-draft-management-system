import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { IconShares } from '@/components/shared/icon-shares'
import { championShare } from '@/components/start/champion-share'

vi.mock('@tanstack/react-router', async () => (await import('../links-mock')).router)
vi.mock('@/components/shared/champion-icon', () => ({
  ChampionIcon: () => null,
}))

describe('championShare', () => {
  it('links the picture to its champion, shows x/n and the league line per champion; greys under 8 games', () => {
    render(
      <IconShares
        label="Picks"
        items={[
          championShare({
            champion: 'Ahri',
            share: { count: 12, total: 20 },
            league: { count: 100, total: 1000 },
            how: 'picked',
            link: { to: '/teams/$team/champions' },
          }),
          championShare({
            champion: 'Jax',
            share: { count: 2, total: 5 },
            how: 'banned_against',
          }),
        ]}
      />,
    )
    expect(screen.getByRole('link', { name: 'Ahri' }).getAttribute('href')).toBe(
      '/teams/$team/champions',
    )
    expect(screen.getByText('12/20')).toBeTruthy()
    const [ahri, jax] = screen.getAllByRole('listitem')
    expect(ahri.dataset.tip).toBe('Ahri\nPicked\n60%, 12/20 games\nLeague: 10%, 1,000 games')
    expect(jax.dataset.tip).toBe('Jax\nBanned against them\n40%, 2/5 games\nFewer than 8 games')
    expect(jax.className).toContain('text-muted-foreground')
  })
})
