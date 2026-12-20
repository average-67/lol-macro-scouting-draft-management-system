import type { ObjectivesOut, Share } from '@/api/generated'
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

/** One measure of the objectives page beside the league's, in its own unit over the games it counts. */
export type MacroLine = {
  name: string
  team: number
  league: number
  games: Share
  unit?: string
  fmt: (v: number) => string
}

const share = (s: Share) => (s.total > 0 ? s.count / s.total : 0)

export const macroLines = (o: ObjectivesOut): MacroLine[] => [
  {
    name: 'Dragon share',
    team: share(o.dragon_share.dragons),
    league: share(o.dragon_share.league),
    games: o.dragon_share.dragons,
    unit: 'dragons',
    fmt: (v) => `${Math.round(v * 100)}%`,
  },
  {
    name: 'Vision score per minute',
    team: o.vision.vision_per_min,
    league: o.vision.league_vision_per_min,
    games: o.vision.games,
    fmt: (v) => v.toFixed(1),
  },
  {
    name: 'Wards cleared per minute',
    team: o.wards_cleared.wards_cleared_per_min,
    league: o.wards_cleared.league_wards_cleared_per_min,
    games: o.wards_cleared.games,
    fmt: (v) => v.toFixed(2),
  },
]

/** First turret, herald, dragon and grubs on the 0 to 15 minute strip; each needs 2 takes for a clock. */
export const earlyMarks = (o: ObjectivesOut): TimelineMark[] =>
  [
    { label: 'First turret', clock: o.first_turret.clock, sample: o.first_turret.took },
    ...o.first_takes.map((s) => ({
      label: `First ${FIRST[s.first]}`,
      clock: s.clock,
      sample: s.took,
    })),
  ].flatMap((m) =>
    m.clock == null ? [] : [{ label: m.label, seconds: m.clock, sample: m.sample }],
  )
