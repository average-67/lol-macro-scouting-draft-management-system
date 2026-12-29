import { expect, it } from 'vitest'
import { chooseTarget, pickTarget } from '@/lib/nav/nav'

it('opens another team on the same page with the opponent only', () => {
  expect(pickTarget('lyon', 'draft', { vs: 'g2' })).toEqual({
    to: '/teams/$team/draft',
    params: { team: 'lyon' },
    search: { vs: 'g2' },
  })
  expect(pickTarget('lyon', undefined, {}).to).toBe('/teams/$team')
})

it('drops the opponent when it is the picked team', () => {
  expect(pickTarget('lyon', 'matchup', { vs: 'lyon' }).search).toEqual({})
})

it('remembers the page the team list was asked from', () => {
  expect(chooseTarget('draft', { vs: 'g2' })).toEqual({
    to: '/teams',
    search: { vs: 'g2', from: '/draft' },
  })
})

it('opens Start from a match, since the picked team did not play it', () => {
  expect(pickTarget('lyon', 'match', { vs: 'g2' }).to).toBe('/teams/$team')
})
