import { renderHook } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { useLinks } from '@/hooks/address/use-links'
import type { Go } from '@/lib/nav/go'

const here = vi.hoisted(() => ({ tab: '', search: {} }))
vi.mock('@/hooks/data/use-teams', () => ({
  useRouteTeam: () => 'c9',
  usePageSearch: () => here.search,
  useTab: () => here.tab,
}))
vi.mock('@/hooks/address/use-carried-search', () => ({ useCarriedSearch: () => ({ vs: 'g2' }) }))

const on = (tab: string, search: object, of?: string) => {
  Object.assign(here, { tab, search })
  return renderHook(() => useLinks(of)).result.current
}
const chosenIn = (go: Go) => JSON.parse(JSON.stringify(go.search))

it('keeps what is chosen on the page itself', () => {
  const search = { window: '2026', side: 'blue', player: 'Zven' }
  expect(chosenIn(on('players', search).player('Thanatos'))).toEqual({
    ...search,
    player: 'Thanatos',
  })
})

it('takes only the window to another page', () => {
  const links = on('players', { window: '2026', side: 'blue', player: 'Zven' })
  expect(chosenIn(links.champion('Azir'))).toEqual({ window: '2026', pick: 'Azir' })
})

it('starts anew on the same page of the other team', () => {
  const links = on('players', { window: '2026', side: 'blue' }, 'lyon')
  expect(links.player('Zinie').params).toEqual({ team: 'lyon' })
  expect(chosenIn(links.player('Zinie'))).toEqual({ window: '2026', player: 'Zinie' })
})

it('opens another team on the same games, and never against itself', () => {
  const links = on('players', { window: '2026' })
  expect(chosenIn(links.team('nrg'))).toEqual({ window: '2026', vs: 'g2' })
  expect(chosenIn(links.team('g2'))).toEqual({ window: '2026' })
})
