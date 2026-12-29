import type { FirstSide, ObjectivesOut } from '@/api/generated'
import { MAP_IMAGE } from '@/components/shared/champion-icon'
import { Glyph } from '@/components/shared/glyph'
import { Hero, PictureTile } from '@/components/shared/hero'
import { usePageSearch, useRouteTeam } from '@/hooks/use-teams'
import type { GlyphName } from '@/lib/game/glyphs'
import { TONE } from '@/lib/game/tones'
import { teamTarget } from '@/lib/nav/nav'
import { numberOf, percent, solid } from '@/lib/stats/shapes'
import { gapPoints } from '@/lib/stats/tip'
import { clock } from '@/lib/text/format'
import { FIRST } from './objective-data'

const THRESHOLD = 10 // points from the league that say something

type First = {
  name: string
  mark: GlyphName
  side: Pick<FirstSide, 'took' | 'league'>
  clock_s: number | null
  league_clock_s: number | null
}

const gapOf = ({ side: { took, league } }: First) =>
  solid(took) && league ? percent(took) - Math.round(100 * league.share) : 0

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
  ].sort((a, b) => Math.abs(gapOf(b)) - Math.abs(gapOf(a)))

/** The mark of an objective, large, over the map. */
const MarkArt = ({ mark, size }: { mark: GlyphName; size: string }) => (
  <span data-tone={TONE[mark]} className="absolute inset-0 grid place-items-center">
    <img src={MAP_IMAGE} alt="" className="absolute inset-0 size-full object-cover opacity-35" />
    <Glyph name={mark} className={`turn relative text-tone [--by:0deg] ${size}`} />
  </span>
)

function lineOf(f: First) {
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
      { label: 'They take it', ...numberOf(f.side.took) },
      ...(f.side.league
        ? [
            {
              label: 'League',
              value: `${Math.round(100 * f.side.league.share)}%`,
              sample: `${f.side.league.blue.total} games`,
            },
          ]
        : []),
      ...(f.clock_s !== null
        ? [
            {
              label: 'Usually at',
              value: clock(f.clock_s),
              sample: `league ${clock(f.league_clock_s)}`,
            },
          ]
        : []),
    ]}
  >
    {lineOf(f)}
  </Hero>
)

/** Another first; it opens where they fight for it. */
export function FirstTile({ f }: FirstProps) {
  const team = useRouteTeam() ?? ''
  const { window, side } = usePageSearch()
  return (
    <PictureTile
      name={
        gapOf(f) && f.side.league
          ? `${gapPoints(percent(f.side.took), 100 * f.side.league.share)} vs league`
          : 'Same as the league'
      }
      call={{
        page: teamTarget(team, 'maps', { window, side }),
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
}
