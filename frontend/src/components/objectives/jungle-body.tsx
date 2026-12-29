import { Link } from '@tanstack/react-router'
import type { FirstClear, Jungle, ObjectivesOut } from '@/api/generated'
import { Bento, Tile } from '@/components/shared/bento'
import { ChampionIcon, TileArt } from '@/components/shared/champion-icon'
import { Hero, PictureTile } from '@/components/shared/hero'
import { Block, Note } from '@/components/shared/layout'
import { usePageSearch, useRouteTeam } from '@/hooks/use-teams'
import { teamTarget } from '@/lib/nav/nav'
import { GREY_UNDER, numberOf, percentOf, solid } from '@/lib/stats/shapes'
import { tip } from '@/lib/stats/tip'
import { clock } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'
import { cn } from '@/lib/utils'
import { StartArt } from './start-art'

const EVEN = 10 // percentage points either side of half
const SHOWN = 10

type Timed = FirstClear & { median_s: number }

export function JungleBody({ o }: { o: ObjectivesOut }) {
  const timed = o.first_clears.filter((c): c is Timed => c.median_s !== null)
  const [most] = timed
  const quickest = timed
    .filter((c) => c.games >= GREY_UNDER && c !== most)
    .toSorted((a, b) => a.median_s - b.median_s)[0]
  const beside = [most, quickest].filter(Boolean).length
  return (
    <Bento page="jungle">
      <Tile id="answer" span={beside ? 8 : 12} tall narrow="row">
        <StartHero j={o.jungle ?? undefined} />
      </Tile>
      {most && (
        <Tile id="most" span={4} tall={beside === 1}>
          <ClearPicture name="Most played" c={most} />
        </Tile>
      )}
      {quickest && (
        <Tile id="quickest" span={4} tall={beside === 1}>
          <ClearPicture name="Quickest first camp" c={quickest} />
        </Tile>
      )}
      <Tile id="clears" span={12}>
        <FirstClears
          list={timed
            .filter((c) => c !== most && c !== quickest)
            .slice(0, SHOWN)
            .toSorted((a, b) => a.median_s - b.median_s)}
        />
      </Tile>
    </Bento>
  )
}

function StartHero({ j }: { j?: Jungle }) {
  const known = j && solid(j.team) ? j.team : undefined
  const top = known ? percentOf(known) : 50
  const half = top >= 50 ? 'Top half' : 'Bottom half'
  const there = (s: { count: number; total: number }) =>
    top >= 50 ? s : { count: s.total - s.count, total: s.total }
  return (
    <Hero
      mark="camp"
      title="Where does the jungler start?"
      lead="Brighter: they start there more often."
      sub={`Where the jungler was at 1:35, out of games with a known start${j ? `, against ${j.split}` : ''}. Past games did not reliably predict later ones in our test: treat it as history.`}
      name={!known ? 'Too few games' : Math.abs(top - 50) < EVEN ? 'Either half' : half}
      note={known && 'A record of past games, not a forecast'}
      art={known && <StartArt top={known} />}
      stats={
        known &&
        j && [
          { label: half, ...numberOf(there(known)) },
          ...(['blue', 'red'] as const)
            .filter((side) => j.league[side].total > 0)
            .map((side) => ({
              label: `League, ${side} side`,
              ...numberOf(there(j.league[side])),
            })),
          ...(j.league.blue.total + j.league.red.total === 0
            ? [{ label: 'Seen at', value: '1:35', sample: 'game clock' }]
            : []),
        ]
      }
    >
      {known
        ? Math.abs(top - 50) < EVEN
          ? 'Their jungler starts on either half of the map.'
          : `Their jungler usually starts on the ${half.toLowerCase()} of the map.`
        : 'Too few games to say where their jungler starts.'}
    </Hero>
  )
}

/** One jungle champion and when it clears its first camp. */
function ClearPicture({ name, c }: { name: string; c: Timed }) {
  const team = useRouteTeam() ?? ''
  const { window } = usePageSearch()
  return (
    <PictureTile
      name={name}
      call={{
        page: teamTarget(team, 'champions', { window, pick: c.champion }),
        title: c.champion,
        value: clock(c.median_s),
        sample: 'first scuttle or grub',
        league: `Median of ${unitCount(c.games)}`,
        art: <TileArt name={c.champion} />,
      }}
    />
  )
}

const FirstClears = ({ list }: { list: Timed[] }) => (
  <Block
    mark="jungle"
    title="How early is the first camp cleared on the others?"
    lead="The quickest first. Pick one to see how they play it."
    sub={`Median game clock of the first scuttle or grub kill, for the next ${SHOWN} champions they play most in the jungle.`}
  >
    {list.length === 0 ? (
      <Note>No other jungle clears recorded in this window.</Note>
    ) : (
      <ul className="grid grid-cols-2 @md:grid-cols-3 @3xl:grid-cols-5 gap-2">
        {list.map((c) => (
          <ClearTile key={c.champion} c={c} />
        ))}
      </ul>
    )}
  </Block>
)

function ClearTile({ c }: { c: Timed }) {
  const team = useRouteTeam() ?? ''
  const { window } = usePageSearch()
  const few = c.games < GREY_UNDER
  return (
    <li>
      <Link
        {...teamTarget(team, 'champions', { window, pick: c.champion })}
        data-tip={tip(
          `First camp on ${c.champion}: ${clock(c.median_s)}`,
          `Median of ${unitCount(c.games)}`,
          few && 'Few games: no verdict',
        )}
        className={cn(
          'press flex h-full items-center gap-3 rounded-md bg-raised p-2.5 no-underline! hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring',
          few && 'text-faint',
        )}
      >
        <ChampionIcon name={c.champion} size={52} />
        <span className="min-w-0">
          <span className="block truncate text-label">{c.champion}</span>
          <span className="block font-label text-xl leading-6 font-bold">{clock(c.median_s)}</span>
          <span className="xn">{unitCount(c.games)}</span>
        </span>
      </Link>
    </li>
  )
}
