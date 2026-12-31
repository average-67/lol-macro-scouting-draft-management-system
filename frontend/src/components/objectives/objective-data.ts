import type { GlyphName } from '@/lib/game/glyphs'
import type { AccuracyKind, FirstSide, ObjectivesOut, Share } from '@/api/generated'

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
  fmt: (v: number) => string
}

const aGame = (n: number, games: number) => (n / Math.max(games, 1)).toFixed(1)

export const dragonsAGame = ({ dragon_share: { dragons }, vision: { games } }: ObjectivesOut) =>
  `${aGame(dragons.count, games.total)}/${aGame(dragons.total, games.total)} a game`

export const macroLines = (o: ObjectivesOut): MacroLine[] => [
  {
    name: 'Vision score a minute',
    kind: 'vision',
    team: o.vision.vision_per_min,
    league: o.vision.league_vision_per_min,
    games: o.vision.games,
    fmt: (v) => v.toFixed(1),
  },
  {
    name: 'Wards cleared a minute',
    kind: 'wards_cleared',
    team: o.wards_cleared.wards_cleared_per_min,
    league: o.wards_cleared.league_wards_cleared_per_min,
    games: o.wards_cleared.games,
    fmt: (v) => v.toFixed(2),
  },
]

export type EarlyMark = {
  label: string
  mark: GlyphName
  seconds: number
  sample: Share
  league: number | null
  all: FirstSide['league']
}

/** First turret, herald, dragon and grubs with the league's median beside; each needs 2 takes for a clock. */
export const earlyMarks = (o: ObjectivesOut): EarlyMark[] =>
  [
    { label: 'First turret', mark: 'turret' as GlyphName, ...o.first_turret },
    ...o.first_takes.map((s) => ({
      label: `First ${FIRST[s.first]}`,
      mark: FIRST[s.first] as GlyphName,
      ...s,
    })),
  ].flatMap((m) =>
    m.clock_s == null
      ? []
      : [
          {
            label: m.label,
            mark: m.mark,
            seconds: m.clock_s,
            sample: m.took,
            league: m.league_clock_s,
            all: m.league,
          },
        ],
  )
