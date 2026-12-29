import type { FirstSide, ObjectivesOut } from '@/api/generated'
import { MAP_IMAGE } from '@/components/shared/champion-icon'
import { Glyph } from '@/components/shared/glyph'
import { Hero, PictureTile } from '@/components/shared/hero'
import type { GlyphName } from '@/lib/game/glyphs'
import { TONE } from '@/lib/game/tones'
import { isSmall, numberOf, percent, solid, wholePercent } from '@/lib/stats/shapes'
import { gamesLine, gapPoints, pointsLine, tip } from '@/lib/stats/tip'
import { clock } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'
import { FIRST } from './objective-data'

const THRESHOLD = 10 // points from the league that say something

type First = {
  name: string
  mark: GlyphName
  side: Pick<FirstSide, 'took' | 'league'>
  clock_s: number | null
  league_clock_s: number | null
}

const compared = ({ side: { took, league } }: First) => solid(took) && !!league

const gapOf = (f: First) =>
  compared(f) ? percent(f.side.took) - Math.round(100 * f.side.league!.share) : 0

const leagueOf = ({ side: { league } }: First) =>
  league ? `league ${wholePercent(100 * league.share)}` : undefined

function takeTip(f: First) {
  const { took, league } = f.side
  if (!league) return undefined
  const games = unitCount(league.blue.total + league.red.total)
  return tip(
    `They take the first ${f.name}`,
    gamesLine(took),
    isSmall(took)
      ? `The league: ${wholePercent(100 * league.share)} (${games})`
      : pointsLine(percent(took), 100 * league.share, 'the league', games),
  )
}

/** Every first of the game, the widest gap to the league first. */
export const firstsOf = (o: ObjectivesOut): First[] =>
  [
    { name: FIRST.tower, mark: 'turret' as const, side: o.first_turret, ...o.first_turret },
    ...o.first_takes.map((s) => ({
      name: FIRST[s.first],
      mark: s.first as GlyphName,
      side: s,
      ...s,
    })),
  ].sort(
    (a, b) => Number(compared(b)) - Number(compared(a)) || Math.abs(gapOf(b)) - Math.abs(gapOf(a)),
  )

/** The mark of an objective, large, over the map. */
const MarkArt = ({ mark, size }: { mark: GlyphName; size: string }) => (
  <span data-tone={TONE[mark]} className="absolute inset-0 grid place-items-center">
    <img src={MAP_IMAGE} alt="" className="absolute inset-0 size-full object-cover opacity-35" />
    <Glyph name={mark} className={`turn relative text-tone [--by:0deg] ${size}`} />
  </span>
)

function lineOf(f: First) {
  if (!compared(f)) return 'Too few games to compare with the league.'
  const by = gapOf(f)
  if (Math.abs(by) < THRESHOLD)
    return 'They take the first objectives about as often as the league.'
  return `They take the first ${f.name} ${by > 0 ? 'more' : 'less'} often than the league.`
}

type FirstProps = { f: First }

export const FirstHero = ({ f }: FirstProps) => (
  <Hero
    mark={f.mark}
    title="What do they take first?"
    lead="The first that is furthest from the league."
    sub="Games they took it first, out of the games where one fell. The league is for their mix of sides. The time is the median of those games."
    name={`First ${f.name}`}
    art={<MarkArt mark={f.mark} size="size-44" />}
    stats={[
      {
        label: 'They take it',
        ...numberOf(f.side.took),
        league: leagueOf(f),
        tip: takeTip(f),
      },
      ...(f.clock_s !== null
        ? [
            {
              label: 'Usually at',
              value: clock(f.clock_s),
              league: `league ${clock(f.league_clock_s)}`,
            },
          ]
        : []),
    ]}
  >
    {lineOf(f)}
  </Hero>
)

export const FirstTile = ({ f }: FirstProps) => (
  <PictureTile
    name={
      !compared(f)
        ? 'Too few games to compare'
        : gapOf(f)
          ? `${gapPoints(percent(f.side.took), 100 * f.side.league!.share)} vs league`
          : 'Same as the league'
    }
    call={{
      title: `First ${f.name}`,
      ...numberOf(f.side.took),
      league:
        f.clock_s === null
          ? undefined
          : `at ${clock(f.clock_s)}, league ${clock(f.league_clock_s)}`,
      art: <MarkArt mark={f.mark} size="size-20" />,
    }}
  />
)
