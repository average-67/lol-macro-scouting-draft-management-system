import type {
  AccuracyRow,
  ChampionCount,
  EconomyOut,
  FlagsOut,
  GameNumberRow,
  HabitsOut,
  MatchupOut,
  ObjectivesOut,
  SeriesState,
  Share,
  SheetOut,
} from '@/api/generated'
import type { BlockRow } from '@/lib/report/csv'
import { type PlanKey, planKeys } from '@/lib/report/keys'
import { live } from '@/lib/stats/shapes'
import { flagLabel, flagMeasure, flagValue, heldFlags } from '@/lib/text/flags'
import { capitalise, clock } from '@/lib/text/format'
import { signedText } from '@/lib/text/units'

export type More = { note?: string; banned?: boolean; champions: ChampionCount[] }

export type Entry = {
  key: string
  name: string
  label?: string
  detail?: string
  value?: string
  champion?: string
  banned?: boolean
  share?: Share
  unit?: string
  more?: More[]
}
export type PlanData = {
  opponent: string
  keys: PlanKey[]
  lineup: Entry[]
  rows: { key: string; title: string; entries: Entry[] }[]
  games: Entry[]
  series: Entry[]
  moments: Entry[]
  headToHead: Entry[]
  held: Entry[]
}
export type Extra = {
  state?: SeriesState
  objectives?: ObjectivesOut
  economy?: EconomyOut
  matchup?: MatchupOut
  habits?: HabitsOut
  flags?: FlagsOut
  accuracy?: AccuracyRow[]
}

const BESIDE = 3
const FIFTEEN = 900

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
      share: c.rate,
    }))

function seriesEntries(st: SeriesState | undefined, team: string, opponent: string): Entry[] {
  if (!st || (st.locked.length === 0 && !Object.values(st.wins).some(Boolean))) return []
  const mine = st.wins[team] ?? 0
  const theirs = st.wins[opponent] ?? 0
  const played = mine + theirs
  return [
    {
      key: 'score',
      name: `${mine}-${theirs}`,
      label: 'Series score',
      detail: st.over ? `Over after game ${st.game_number}` : `Game ${st.game_number} next`,
      ...(played > 0 && { share: { count: mine, total: played } }),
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

const gameEntries = (games: GameNumberRow[] = []): Entry[] =>
  games.flatMap(({ game_number, top_picks: [top, ...picks], top_bans }) =>
    top
      ? [
          {
            key: `game:${game_number}`,
            label: `Game ${game_number}`,
            name: top.champion,
            champion: top.champion,
            share: top.rate,
            more: [
              { note: 'Also pick', champions: picks.slice(0, BESIDE) },
              { note: 'Ban', banned: true, champions: top_bans.slice(0, BESIDE) },
            ],
          },
        ]
      : [],
  )

function momentEntries(o?: ObjectivesOut, e?: EconomyOut): Entry[] {
  const gd15 = e?.gd15
  const timed = [
    ...(o
      ? [
          ...o.first_takes.map((f) => ({ ...f, key: f.first as string, name: `First ${f.first}` })),
          { ...o.first_turret, key: 'turret', name: 'First turret' },
        ]
          .filter((t) => live(t.took))
          .map(({ key, name, took, clock_s }) => ({
            at: clock_s ?? Infinity,
            entry: {
              key: `obj:${key}`,
              name,
              ...(clock_s && { label: clock(clock_s) }),
              share: took,
            },
          }))
      : []),
    ...(gd15 && live(gd15.ahead_in)
      ? [
          {
            at: FIFTEEN,
            entry: {
              key: 'eco:gd15',
              label: clock(FIFTEEN),
              name: 'Ahead in gold',
              ...(gd15.gold_at_15 !== null && { detail: `${signedText(gd15.gold_at_15)} gold` }),
              share: gd15.ahead_in,
            },
          },
        ]
      : []),
  ]
  return [
    ...timed.toSorted((a, b) => a.at - b.at).map((x) => x.entry),
    ...(o && live(o.dragon_share.dragons)
      ? [
          {
            key: 'obj:dragons',
            label: 'All game',
            name: 'Dragons',
            unit: 'dragons',
            share: o.dragon_share.dragons,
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
    { key: 'h2h:series', name: 'Series won', rate: h.series_won, unit: 'series' },
    { key: 'h2h:blue', name: 'Won on blue', rate: h.blue },
    { key: 'h2h:red', name: 'Won on red', rate: h.red },
    { key: 'h2h:first', name: 'Picked first', rate: h.first_pick },
  ]
    .filter((x) => live(x.rate))
    .map((x) => ({ key: x.key, name: x.name, unit: x.unit, share: x.rate }))
}

function heldEntries(
  f: FlagsOut | undefined,
  accuracy: AccuracyRow[] | undefined,
  mainOf: (player: string) => string | undefined,
): Entry[] {
  const held = heldFlags(f?.flags, accuracy).filter((x) => x.total > 0)
  return [...new Map(held.map((x) => [x.subject || x.kind, x])).values()].map((x) => {
    const m = flagMeasure(x)
    const label = flagLabel({ ...x, subject: null })
    return {
      key: `held:${x.kind}:${x.subject || ''}`,
      name: x.subject || label,
      ...(x.subject && { detail: label, champion: mainOf(x.subject) }),
      ...(m && {
        value: flagValue(x),
        ...(Number(m.league) && !x.subject && { detail: `League ${m.league}` }),
      }),
      share: { count: x.count, total: x.total },
    }
  })
}

export function planData(
  s: SheetOut,
  opponent: string,
  extra: Extra = {},
  slugs: { team: string; opponent?: string; tag?: string } = { team: '' },
): PlanData {
  const aimed = s.team_bans.map((b) => ({ champion: b.subject, rate: b.rate }))
  const who = slugs.tag || slugs.team
  const rows = [
    { key: 'They ban first', title: `${who} ban first`, entries: cells(s.first_bans, 'ban') },
    { key: 'They pick first', title: `${who} pick first`, entries: cells(s.first_picks, 'pick') },
    {
      key: `They banned against ${opponent}`,
      title: `${who} banned against ${opponent}`,
      entries: cells(aimed, 'aimed'),
    },
  ].filter((r) => r.entries.length > 0)
  return {
    opponent,
    keys: planKeys(s, extra),
    rows,
    games: gameEntries(extra.habits?.by_game_number ?? undefined),
    series: slugs.opponent ? seriesEntries(extra.state, slugs.team, slugs.opponent) : [],
    moments: momentEntries(extra.objectives, extra.economy),
    headToHead: headToHeadEntries(extra.matchup),
    held: heldEntries(
      extra.flags,
      extra.accuracy,
      (player) =>
        s.players.find((p) => p.name === player)?.champions.find((c) => c.games.count > 0)
          ?.champion,
    ),
    lineup: s.players.map((p) => {
      const [main, ...others] = p.champions.filter((c) => c.games.count > 0)
      return {
        key: p.name,
        name: p.name,
        label: p.role ? capitalise(p.role) : 'Role n/a',
        detail: main?.champion,
        champion: main?.champion,
        ...(main && { share: main.games }),
        more: [
          {
            champions: others
              .slice(0, BESIDE)
              .map((c) => ({ champion: c.champion, rate: c.games })),
          },
        ],
      }
    }),
  }
}

export const entryRows = (entries: Entry[]): BlockRow[] =>
  entries.flatMap((e) => [
    {
      keys: [e.key],
      item: e.name,
      detail: [
        { k: `${e.key}:label`, text: e.label },
        { k: `${e.key}:sub`, text: e.detail },
        { text: e.value },
      ],
      share: e.share,
      unit: e.unit,
    },
    ...(e.more ?? []).flatMap(({ note, champions }) =>
      champions.map((c) => ({
        keys: [e.key],
        item: c.champion,
        itemKey: `${e.key}:more:${c.champion}`,
        detail: [note ?? 'Also play', e.label].filter(Boolean).join(' - '),
        share: c.rate,
        unit: e.unit,
      })),
    ),
  ])
