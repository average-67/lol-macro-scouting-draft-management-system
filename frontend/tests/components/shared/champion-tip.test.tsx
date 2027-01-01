import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { ChampionIcon } from '@/components/shared/pictures/champion-icon'
import { cardOf } from '@/lib/app/tips/tips'

afterEach(cleanup)

const draw = (state: { banned?: boolean; quiet?: boolean; bare?: boolean }) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ChampionIcon name="Ahri" {...state} />
    </QueryClientProvider>,
  ).container

const cardFor = (state: { banned?: boolean; quiet?: boolean }) =>
  cardOf(draw(state).querySelector('[data-tip]')!)

it('names a champion quietly and tells a ban or a lock', () => {
  expect(cardFor({})).toMatchObject({ title: 'Ahri', quiet: true })
  expect(cardFor({ banned: true })).toMatchObject({ sub: 'Banned', quiet: false })
  expect(cardFor({ quiet: true })).toMatchObject({ sub: 'Locked', quiet: false })
})

it('leaves the tooltip to the row around it when bare', () => {
  expect(draw({ banned: true, bare: true }).querySelector('[data-tip]')).toBeNull()
})
