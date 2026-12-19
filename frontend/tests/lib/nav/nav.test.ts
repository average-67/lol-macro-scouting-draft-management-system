import { describe, expect, it } from 'vitest'
import { pageOf, teamFromPath, teamTarget } from '@/lib/nav/nav'

describe('teamFromPath', () => {
  it('reads the team of a page path or an api key', () => {
    expect(teamFromPath('/teams/cloud9-kia')).toBe('cloud9-kia')
    expect(teamFromPath('/teams/cloud9-kia/draft')).toBe('cloud9-kia')
    expect(teamFromPath('/api/teams/a/filters')).toBe('a')
  })

  it('is undefined outside a team', () => {
    expect(teamFromPath('/teams')).toBeUndefined()
    expect(teamFromPath('/about')).toBeUndefined()
  })
})

describe('pageOf', () => {
  it('names the page of a team path and nothing for Start or other paths', () => {
    expect(pageOf('/teams/cloud9-kia/draft')).toBe('draft')
    expect(pageOf('/teams/cloud9-kia/maps/')).toBe('maps')
    expect(pageOf('/teams/$team/players')).toBe('players')
    expect(pageOf('/teams/cloud9-kia')).toBeUndefined()
    expect(pageOf('/teams/cloud9-kia/operator')).toBeUndefined()
    expect(pageOf('/accuracy')).toBeUndefined()
  })
})

describe('teamTarget', () => {
  it('opens a page of the team, or its Start', () => {
    expect(teamTarget('a', 'draft', { vs: 'b' })).toEqual({
      to: '/teams/$team/draft',
      params: { team: 'a' },
      search: { vs: 'b' },
    })
    expect(teamTarget('a').to).toBe('/teams/$team')
  })
})
