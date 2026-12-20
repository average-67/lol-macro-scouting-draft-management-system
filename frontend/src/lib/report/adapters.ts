import type { Rate, SheetOut, Unit } from '@/api/generated'
import { solid } from '@/lib/stats/rate'
import { capitalise } from '@/lib/text/format'

/**
 * The one place the planner reads the API. Blocks take `PlanData` only, so when the API's numbers become `{count,total}` shares, only this file changes.
 * Today it reads `/sheet`; `Rate` is turned into a `Share` here.
 */
export type Share = { count: number; total: number }
/** One line of a block. `key` is the tile key the editor keeps or drops; `champion` draws the icon. */
export type Entry = {
  key: string
  name: string
  label?: string
  detail?: string
  champion?: string
  banned?: boolean
  share?: Share
  unit?: Unit
  /** n under 8: the number stays, nothing is said about it. */
  grey?: boolean
}
export type PlanData = {
  opponent: string
  calls: Entry[]
  lineup: Entry[]
  rows: { title: string; entries: Entry[] }[]
}

const asShare = (r: Rate) => ({ share: { count: r.x, total: r.n }, unit: r.unit, grey: r.thin })
const habit = (r: Rate) => solid(r) && (100 * r.x) / r.n >= 20

/** "12 of 20 games": every number with its sample. */
export const shareText = (s: Share, unit = 'games') => `${s.count} of ${s.total} ${unit}`

type Counted = { champion: string; rate: Rate }[]
const cells = (rows: Counted, kind: string): Entry[] =>
  rows
    .filter((c) => c.rate.n > 0)
    .slice(0, 5)
    .map((c) => ({
      key: `${kind}:${c.champion}`,
      name: c.champion,
      champion: c.champion,
      banned: kind !== 'pick',
      ...asShare(c.rate),
    }))

function calls(s: SheetOut, aimed: Counted, opponent: string): Entry[] {
  const pool = s.players
    .flatMap((p) => p.champions.map((c) => ({ player: p.name, ...c })))
    .filter((c) => solid(c.games))
    .sort((a, b) => b.games.x / b.games.n - a.games.x / a.games.n)[0]
  const one = (label: string, champion: string, r: Rate, banned?: boolean): Entry[] =>
    habit(r)
      ? [{ key: label + champion, label, name: champion, champion, banned, ...asShare(r) }]
      : []
  const ban = s.first_bans.find((c) => solid(c.rate))
  const pick = s.first_picks.find((c) => solid(c.rate))
  const hit = aimed.find((c) => solid(c.rate))
  return [
    ...(ban ? one('Their first ban', ban.champion, ban.rate, true) : []),
    ...(pick ? one('Their first pick', pick.champion, pick.rate) : []),
    ...(pool ? one(`${pool.player} plays`, pool.champion, pool.games) : []),
    ...(hit ? one(`Banned vs ${opponent}`, hit.champion, hit.rate, true) : []),
  ]
}

export function planData(s: SheetOut, opponent: string, hasOpponent: boolean): PlanData {
  const aimed = hasOpponent ? s.our_bans.map((b) => ({ champion: b.subject, rate: b.rate })) : []
  const rows = [
    { title: 'They ban first', entries: cells(s.first_bans, 'ban') },
    { title: 'They pick first', entries: cells(s.first_picks, 'pick') },
    { title: `Banned against them by ${opponent}`, entries: cells(aimed, 'aimed') },
  ].filter((r) => r.entries.length > 0)
  return {
    opponent,
    calls: calls(s, aimed, opponent),
    rows,
    lineup: s.players.map((p) => {
      const main = p.champions.find((c) => c.games.x > 0)
      return {
        key: p.name,
        name: p.name,
        label: p.role ? capitalise(p.role) : 'Role n/a',
        detail: main?.champion,
        champion: main?.champion,
        ...(main && asShare(main.games)),
      }
    }),
  }
}
