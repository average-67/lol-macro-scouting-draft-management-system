import { describe, expect, it } from 'vitest'
import { chooseTarget, pickTarget } from '@/lib/nav/nav'

describe('pickTarget', () => {
  it('drops the window, since windows are per team', () => {
    expect(pickTarget('lyon', 'draft', { window: '2026', vs: 'g2' })).toEqual({
      to: '/teams/$team/draft',
      params: { team: 'lyon' },
      search: { window: undefined, vs: 'g2' },
    })
  })

  it('drops vs when it is the picked team', () => {
    expect(pickTarget('lyon', 'matchup', { vs: 'lyon', gone: 'Ahri' }).search).toEqual({
      window: undefined,
      vs: undefined,
      gone: 'Ahri',
    })
  })

  it('keeps the other filters', () => {
    expect(pickTarget('lyon', undefined, { window: 'all', side: 'blue', game: 2 })).toEqual({
      to: '/teams/$team',
      params: { team: 'lyon' },
      search: { window: undefined, vs: undefined, side: 'blue', game: 2 },
    })
  })

  it('opens Start from a match, since the picked team did not play it', () => {
    const { to, search } = pickTarget('lyon', 'match', { match: 'k', vs: 'g2' })
    expect(to).toBe('/teams/$team')
    expect(search).not.toHaveProperty('match')
  })

  it('opens the page the team list was asked from, with its filters', () => {
    const asked = chooseTarget('draft', { window: '2026', vs: 'g2' })
    expect(asked).toEqual({ to: '/teams', search: { window: '2026', vs: 'g2', from: '/draft' } })
    const { from, ...filters } = asked.search as Record<string, unknown>
    expect(pickTarget('lyon', (from as string).slice(1) as 'draft', filters)).toEqual({
      to: '/teams/$team/draft',
      params: { team: 'lyon' },
      search: { window: undefined, vs: 'g2' },
    })
  })
})
