import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { cardOf } from '@/lib/app/tips'

afterEach(cleanup)

const cardFor = (state: { banned?: boolean; quiet?: boolean }) => {
  const { container } = render(
    <QueryClientProvider client={new QueryClient()}>
      <ChampionIcon name="Ahri" {...state} />
    </QueryClientProvider>,
  )
  return cardOf(container.querySelector('[data-tip]')!)
}

it('names a champion quietly and tells a ban or a lock', () => {
  expect(cardFor({})).toMatchObject({ title: 'Ahri', quiet: true })
  expect(cardFor({ banned: true })).toMatchObject({ sub: 'Banned', quiet: false })
  expect(cardFor({ quiet: true })).toMatchObject({ sub: 'Locked', quiet: false })
})
