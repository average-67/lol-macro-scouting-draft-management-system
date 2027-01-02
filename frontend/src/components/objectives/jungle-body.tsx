import type { Compared, FirstClear, Jungle, ObjectivesOut } from '@/api/generated'
import { Bento, Tile } from '@/components/shared/layout/bento'
import { TileArt, WideArt } from '@/components/shared/pictures/champion-icon'
import { Hero, PictureTile } from '@/components/shared/cards/hero'
import { Block, Note } from '@/components/shared/layout/block'
import { PhotoTile } from '@/components/shared/cards/photo-tile'
import { useTop } from '@/components/shared/layout/use-top'
import { FILL } from '@/components/draft/room/sides'
import { useLinks } from '@/hooks/address/use-links'
import { GREY_UNDER, numberOf, percentOf, percentText, solid, xOfN } from '@/lib/stats/shapes'
import { shareCard } from '@/lib/stats/tip-cards'
import { capitalise, clock } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'
import { EarlyStats, playsOf } from '@/components/objectives/early/early-jungle'
import { JunglerKills } from '@/components/objectives/early/jungler-kills'
import { JunglerMap } from './jungler-map'
import { StartArt } from './start-art'

const EVEN = 10
const SHOWN = 8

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
      <Tile id="answer" span={beside ? 8 : 12} tall={beside > 0} narrow="row">
        <StartHero j={o.jungle ?? undefined} scuttles={o.early_jungle.scuttles} />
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
      <Tile id="places" span={12}>
        <JunglerMap />
      </Tile>
      <Tile id="lane-kills" span={12}>
        <JunglerKills early={o.early_jungle} />
      </Tile>
      <Tile id="clears" span={12}>
        <FirstClears list={timed.filter((c) => c !== most && c !== quickest)} others={beside > 0} />
      </Tile>
      {playsOf(o.early_jungle).length > 0 && (
        <Tile id="early" span={12}>
          <EarlyStats early={o.early_jungle} />
        </Tile>
      )}
    </Bento>
  )
}

const unknownLine = (j?: Jungle) =>
  j?.team.total
    ? `Their jungler has a known start in ${unitCount(j.team.total)}: too few to say which half.`
    : 'No game of theirs has a known jungler start.'

const SIDES = ['blue', 'red'] as const

type StartHeroProps = { j?: Jungle; scuttles: Compared }

function StartHero({ j, scuttles }: StartHeroProps) {
  const known = j && solid(j.team) ? j.team : undefined
  const top = known ? percentOf(known) : 50
  const half = top >= 50 ? 'Top half' : 'Bottom half'
  const there = (s: { count: number; total: number }) =>
    top >= 50 ? s : { count: s.total - s.count, total: s.total }
  const league = SIDES.flatMap((side) => {
    const share = j && there(j.league[side])
    return solid(share) ? [{ side, share }] : []
  })
  return (
    <Hero
      mark="camp"
      title="Jungle start"
      lead="Brighter: they start there more often."
      sub={`Where the jungler was at 1:35, out of games with a known start${j ? `, against ${j.split}` : ''}. Past games did not reliably predict later ones in our test: treat it as history.`}
      name={!known ? 'Too few games' : Math.abs(top - 50) < EVEN ? 'Either half' : half}
      note={j && `Season ${j.split.slice(-4)}${known ? ', not a forecast' : ''}`}
      art={known && <StartArt top={known} />}
      stats={
        known && [
          {
            label: half,
            ...numberOf(there(known)),
            league: league.length
              ? `league ${league.map((l) => `${percentText(l.share)}\u00a0${l.side}`).join(', ')}`
              : undefined,
            tip: league.length
              ? {
                  title: half,
                  sub: 'By side',
                  rows: league.map(({ side, share }) => ({
                    name: `${capitalise(side)} side`,
                    look: FILL[side],
                    league: { value: percentText(share), count: xOfN(share) },
                  })),
                }
              : undefined,
          },
          {
            label: 'Scuttle crabs',
            ...numberOf(scuttles.team, 'crabs'),
            league: scuttles.league ? `league ${percentText(scuttles.league)}` : undefined,
            tip: shareCard('Scuttle crabs before 14:00', scuttles.team, {
              unit: 'crabs',
              league: scuttles.league,
            }),
          },
        ]
      }
      said={
        known
          ? Math.abs(top - 50) < EVEN
            ? 'Their jungler starts on either half of the map.'
            : `Their jungler usually starts on the ${half.toLowerCase()} of the map.`
          : unknownLine(j)
      }
    />
  )
}

function ClearPicture({ name, c }: { name: string; c: Timed }) {
  const links = useLinks()
  return (
    <PictureTile
      name={name}
      call={{
        page: links.champion(c.champion),
        title: c.champion,
        value: clock(c.median_s),
        sample: 'first scuttle or grub',
        few: c.games < GREY_UNDER,
        tip: `Median of ${unitCount(c.games)}`,
        art: <TileArt name={c.champion} />,
      }}
    />
  )
}

type FirstClearsProps = { list: Timed[]; others: boolean }

function FirstClears({ list, others }: FirstClearsProps) {
  const { rows, toggle } = useTop('clears', list, SHOWN)
  const shown = rows.toSorted(
    (a, b) =>
      Number(a.games < GREY_UNDER) - Number(b.games < GREY_UNDER) || a.median_s - b.median_s,
  )
  return (
    <Block
      mark="jungle"
      title={`First camp timing${others ? ' on other champions' : ''}`}
      lead={`The quickest first, those under ${GREY_UNDER} games last. Press one to see how they play it.`}
      sub={`Median game clock of the first scuttle or grub kill. The first ${SHOWN} are the champions they play most in the jungle.`}
    >
      {shown.length === 0 ? (
        <Note>No {others ? 'other ' : ''}jungle clears recorded in this window.</Note>
      ) : (
        <ul className="grid grid-cols-2 gap-2 @md:grid-cols-4 @4xl:grid-cols-8">
          {shown.map((c) => (
            <ClearTile key={c.champion} c={c} />
          ))}
        </ul>
      )}
      {toggle}
    </Block>
  )
}

function ClearTile({ c }: { c: Timed }) {
  const links = useLinks()
  return (
    <li>
      <PhotoTile
        go={links.champion(c.champion)}
        art={<WideArt name={c.champion} />}
        name={c.champion}
        value={clock(c.median_s)}
        sample={c.games < GREY_UNDER && unitCount(c.games)}
        tip={`Median of ${unitCount(c.games)}`}
        className="min-h-32"
      />
    </li>
  )
}
