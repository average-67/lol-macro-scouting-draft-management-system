import type {
  AccuracyRow,
  EconomyOut,
  FlagsOut,
  MatchupOut,
  ObjectivesOut,
  SeriesState,
  Share,
  SheetOut,
} from '@/api/generated'
import { xOfN } from '@/lib/stats/count'
import { solid, rankOf } from '@/lib/stats/shapes'
import { flagLabel, flagMeasure, heldFlags } from '@/lib/text/flags'
import { capitalise } from '@/lib/text/format'
import { GRID_LINE } from '@/lib/text/notices'

/**
 * The one place the planner reads the API. Blocks take `PlanData` only, so a change in the API's fields changes only this file.
 * Today it reads `/sheet`.
 */
/** One line of a block. `key` is the tile key the editor keeps or drops; `champion` draws the icon. */
export type Entry = {
  key: string
  name: string
  label?: string
  detail?: string
  /** A measure in its own unit ("+320 gold on average"); its sample is `share`. */
  value?: string
  champion?: string
  banned?: boolean
  share?: Share
  mean?: boolean
  /** What the share counts, when not games. */
  unit?: string
}
export type PlanData = {
  opponent: string
  calls: Entry[]
  lineup: Entry[]
  rows: { title: string; entries: Entry[] }[]
  series: Entry[]
  objectives: Entry[]
  economy: Entry[]
  headToHead: Entry[]
  held: Entry[]
}
/** The answers beside `/sheet` the extra blocks read; each is absent while it loads or when it fails. */
export type Extra = {
  state?: SeriesState
  objectives?: ObjectivesOut
  economy?: EconomyOut
  matchup?: MatchupOut
  flags?: FlagsOut
  /** The accuracy rows: a flag is held up only when its row says so. */
  accuracy?: AccuracyRow[]
}

// shortcut: the contract does not say which games are Open Access, so the line is always on. Upgrade: the contract switch replaces this constant.
export const USES_OPEN_ACCESS = true
/** The data line for the sheet and the CSV: only when the numbers include Open Access games. */
export const dataLine = () => (USES_OPEN_ACCESS ? GRID_LINE : undefined)

const asShare = (share: Share) => ({ share })
const habit = (r: Share) => solid(r) && (100 * r.count) / r.total >= 20

/** "12 of 20 games": every number with its sample. */
export const shareText = xOfN

type Counted = { champion: string; rate: Share }[]
const cells = (rows: Counted, kind: string): Entry[] =>
  rows
    .filter((c) => c.rate.total > 0)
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
    .sort((a, b) => rankOf(b.games) - rankOf(a.games))[0]
  const one = (label: string, champion: string, r: Share, banned?: boolean): Entry[] =>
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

const live = (r?: Share | null): r is Share => !!r && r.total > 0
const gold = (v: number) => `${v > 0 ? '+' : ''}${Math.round(v)} gold`

function seriesEntries(st: SeriesState | undefined, team: string, opponent: string): Entry[] {
  if (!st) return []
  const mine = st.wins[team] ?? 0
  const theirs = st.wins[opponent] ?? 0
  const played = mine + theirs
  return [
    {
      key: 'score',
      name: `${mine}-${theirs}`,
      label: 'Series score',
      detail: st.over ? `Over after game ${st.game_number}` : `Game ${st.game_number} next`,
      ...(played > 0 && asShare({ count: mine, total: played })),
    },
    ...st.locked.map((c) => ({
      key: `locked:${c}`,
      name: c,
      champion: c,
      label: 'Gone for both',
      banned: true,
    })),
  ]
}

function objectiveEntries(o?: ObjectivesOut): Entry[] {
  if (!o) return []
  const takes = [
    ...o.first_takes.map((f) => ({ key: f.first, name: `First ${f.first}`, rate: f.took })),
    { key: 'turret', name: 'First turret', rate: o.first_turret.took },
  ]
  return [
    ...takes
      .filter((t) => live(t.rate))
      .map((t) => ({ key: `obj:${t.key}`, name: t.name, ...asShare(t.rate) })),
    ...(live(o.dragon_share.dragons)
      ? [
          {
            key: 'obj:dragons',
            name: 'Dragons taken',
            unit: 'dragons',
            ...asShare(o.dragon_share.dragons),
          },
        ]
      : []),
  ]
}

function economyEntries(e?: EconomyOut): Entry[] {
  if (!e) return []
  return [
    ...(e.gd15 && live(e.gd15.ahead_in)
      ? [
          {
            key: 'eco:gd15',
            name: 'Gold at 15:00',
            value:
              e.gd15.gold_at_15 === null
                ? 'ahead in'
                : `${gold(e.gd15.gold_at_15)} on average, ahead in`,
            ...asShare(e.gd15.ahead_in),
          },
        ]
      : []),
  ]
}

function headToHeadEntries(m?: MatchupOut): Entry[] {
  const h = m?.head_to_head
  if (!h) return []
  return [
    { key: 'h2h:games', name: 'Games won against them', rate: h.games },
    { key: 'h2h:series', name: 'Series won', rate: h.series_won },
    { key: 'h2h:blue', name: 'Won on blue', rate: h.blue },
    { key: 'h2h:red', name: 'Won on red', rate: h.red },
    { key: 'h2h:first', name: 'Picked first', rate: h.first_pick },
  ]
    .filter((x) => live(x.rate))
    .map((x) => ({ key: x.key, name: x.name, ...asShare(x.rate) }))
}

/** The calls that held up: every `/flags` row whose test held up, worded as on Start (`flagLabel`, `flagMeasure`). */
function heldEntries(f?: FlagsOut, accuracy?: AccuracyRow[]): Entry[] {
  return heldFlags(f?.flags, accuracy)
    .filter((x) => x.total > 0)
    .map((x) => {
      const m = flagMeasure(x)
      const unit = m?.unit && (m.unit === '%' ? '%' : ` ${m.unit}`)
      return {
        key: `held:${x.kind}:${x.subject}`,
        name: flagLabel(x),
        ...(m && {
          mean: true,
          value: `${m.value.toFixed(m.digits)}${unit}${m.league === undefined ? '' : `, league ${m.league}`}`,
        }),
        share: { count: x.count, total: x.total },
      }
    })
}

export function planData(
  s: SheetOut,
  opponent: string,
  hasOpponent: boolean,
  extra: Extra = {},
  slugs: { team: string; opponent?: string } = { team: '' },
): PlanData {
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
    series: slugs.opponent ? seriesEntries(extra.state, slugs.team, slugs.opponent) : [],
    objectives: objectiveEntries(extra.objectives),
    economy: economyEntries(extra.economy),
    headToHead: headToHeadEntries(extra.matchup),
    held: heldEntries(extra.flags, extra.accuracy),
    lineup: s.players.map((p) => {
      const main = p.champions.find((c) => c.games.count > 0)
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
