import { expect, it } from 'vitest'
import type { Line, Option } from '@/api/generated'
import { planCalls } from '@/lib/draft/plan-calls'

const names = (...all: string[]) => all.map((champion) => ({ champion }) as Option)
const line = (champion: string, instead: string[], in_pool_of: string | null = 'Blaber') =>
  ({ champion, instead, in_pool_of }) as Line

it('leaves them the bans they make themselves, and readies a champion nobody is expected to ban', () => {
  const plan = planCalls(names('Vi', 'Azir'), names('Azir', 'Olaf'), [
    line('Jinx', ['Zeri']),
    line('Vi', ['Azir', 'Olaf', 'Jarvan IV']),
  ])
  expect(plan.expect).toEqual(['Vi', 'Azir'])
  expect(plan.ban?.champion).toBe('Olaf')
  expect(plan.ready).toMatchObject({ champion: 'Jarvan IV', line: { champion: 'Vi' } })
})

it('has nobody to ready when their bans aim at no pool or leave no name free', () => {
  const aims = [line('Vi', ['Zeri'], null), line('Vi', ['Azir'])]
  expect(planCalls(names('Vi', 'Azir'), names('Vi'), aims)).toMatchObject({
    ban: { champion: 'Vi' },
    ready: undefined,
  })
})
