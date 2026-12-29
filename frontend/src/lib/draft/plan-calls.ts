import type { Line, Option } from '@/api/generated'

/**
 * What to do about an opponent's first bans: the names to expect, the ban left for us and the next one, and the
 * champion to have ready for the player they aim at. `target` is what they ban against us.
 */
export function planCalls(theirs: Option[], ours: Option[], target: Line[]) {
  const expect = theirs.map((o) => o.champion)
  const open = ours.filter((o) => !expect.includes(o.champion))
  const ban = open.at(0) ?? ours.at(0)
  const free = (l: Line) => l.instead.find((c) => !expect.includes(c) && c !== ban?.champion)
  const aimed = target.filter((l) => l.in_pool_of && free(l))
  const line = aimed.find((l) => expect.includes(l.champion)) ?? aimed.at(0)
  return { expect, ban, next: open.at(1), ready: line && { champion: free(line)!, line } }
}
