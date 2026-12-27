import { GLYPHS, type GlyphName } from '@/lib/game/glyphs'
import { isSmall } from '@/lib/stats/shapes'
import type { AccuracyKind, ObjectivesOut, Share } from '@/api/generated'
import type { TimelineMark } from '@/components/viz/timeline-strip'

export const FIRST = {
  tower: 'turret',
  herald: 'herald',
  dragon: 'dragon',
  blood: 'blood',
  grubs: 'grubs',
} as const

export const TURRET = (t: string) =>
  `${t.slice(0, -1) === 'bot' ? 'Bot' : t.startsWith('top') ? 'Top' : 'Mid'} lane, ${['outer', 'inner', 'inhibitor'][Number(t.slice(-1)) - 1]} turret`

/** One measure of the objectives page beside the league's, in its own unit over the games it counts; null: too few games. */
export type MacroLine = {
  name: string
  kind: AccuracyKind
  team: number | null
  league: number | null
  games: Share
  unit?: string
  fmt: (v: number) => string
  teamText?: string
  /** Said instead of the sample: the same number as an average a game. */
  note?: string
}

const aGame = (n: number, games: number) => (n / Math.max(games, 1)).toFixed(1)

const share = (s: Share) => (s.total > 0 ? s.count / s.total : null)

export const macroLines = (o: ObjectivesOut): MacroLine[] => [
  {
    name: 'Dragon share',
    kind: 'dragon_share',
    team: share(o.dragon_share.dragons),
    league: share(o.dragon_share.league),
    games: o.dragon_share.dragons,
    unit: 'dragons',
    note: `${aGame(o.dragon_share.dragons.count, o.vision.games.total)} of ${aGame(o.dragon_share.dragons.total, o.vision.games.total)} a game`,
    fmt: (v) => `${Math.round(v * 100)}%`,
    teamText: isSmall(o.dragon_share.dragons)
      ? `${o.dragon_share.dragons.count} of ${o.dragon_share.dragons.total}`
      : undefined,
  },
  {
    name: 'Vision score per minute',
    kind: 'vision',
    team: o.vision.vision_per_min,
    league: o.vision.league_vision_per_min,
    games: o.vision.games,
    fmt: (v) => v.toFixed(1),
  },
  {
    name: 'Wards cleared per minute',
    kind: 'wards_cleared',
    team: o.wards_cleared.wards_cleared_per_min,
    league: o.wards_cleared.league_wards_cleared_per_min,
    games: o.wards_cleared.games,
    fmt: (v) => v.toFixed(2),
  },
]

export type EarlyMark = TimelineMark & { league: number | null }

/** First turret, herald, dragon and grubs with the league's median beside; each needs 2 takes for a clock. */
export const earlyMarks = (o: ObjectivesOut): EarlyMark[] =>
  [
    {
      label: 'First turret',
      clock: o.first_turret.clock_s,
      league: o.first_turret.league_clock_s,
      sample: o.first_turret.took,
    },
    ...o.first_takes.map((s) => ({
      label: `First ${FIRST[s.first]}`,
      clock: s.clock_s,
      league: s.league_clock_s,
      sample: s.took,
    })),
  ].flatMap((m) =>
    m.clock == null
      ? []
      : [{ label: m.label, seconds: m.clock, sample: m.sample, league: m.league }],
  )

/** Our mark for an objective, from its name; not every objective has one. */
export const markOf = (label: string) =>
  (Object.keys(GLYPHS) as GlyphName[]).find((g) => label.toLowerCase().includes(g))
