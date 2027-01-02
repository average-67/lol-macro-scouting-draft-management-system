import type { Line, Option } from '@/api/generated'

export function planCalls(theirs: Option[], ours: Option[], target: Line[]) {
  const expect = theirs.map((o) => o.champion)
  const open = ours.filter((o) => !expect.includes(o.champion))
  const ban = open.at(0) ?? ours.at(0)
  const free = (l: Line) => l.instead.find((c) => !expect.includes(c) && c !== ban?.champion)
  const aimed = target.filter((l) => l.in_pool_of && free(l))
  const line = aimed.find((l) => expect.includes(l.champion)) ?? aimed.at(0)
  return {
    expect,
    rates: theirs.map((o) => o.rate),
    ban,
    next: open.at(1),
    ready: line && { champion: free(line)!, line },
  }
}
