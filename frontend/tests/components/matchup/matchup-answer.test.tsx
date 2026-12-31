import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { BanTile, ReadyTile } from '@/components/matchup/matchup-answer'
import type { usePlan } from '@/components/start/answer'

vi.mock('@/hooks/address/use-links', async () => (await import('../../helpers/links-mock')).links)
vi.mock('@tanstack/react-router', async () => (await import('../../helpers/links-mock')).router)
vi.mock('@/hooks/data/use-teams', async () => (await import('../../helpers/links-mock')).teams)
vi.mock('@/components/shared/cards/holds', () => ({ Holds: () => null }))
vi.mock('@/components/shared/pictures/champion-icon', () => ({ TileArt: () => null }))
vi.mock('@/components/shared/bento', () => ({ TileTools: () => null }))

it('tells the other team what to ban and whom to have ready', () => {
  const rate = { count: 9, total: 12 }
  const plan = {
    expect: [],
    ban: { champion: 'Vi', rate, why: [] },
    ready: { champion: 'Yone', line: { champion: 'Lux', in_pool_of: 'Faker', rate } },
  } as unknown as NonNullable<ReturnType<typeof usePlan>>
  const slugs = { team: 'a', opponent: 'b' }
  render(
    <>
      <BanTile plan={plan} slugs={slugs} />
      <ReadyTile plan={plan} slugs={slugs} />
    </>,
  )
  expect(screen.getByText('b should ban')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Vi' }).getAttribute('href')).toBe('/a/champions/Vi')
  expect(screen.getByRole('link', { name: 'Yone' }).getAttribute('href')).toBe('/b/champions/Yone')
})
