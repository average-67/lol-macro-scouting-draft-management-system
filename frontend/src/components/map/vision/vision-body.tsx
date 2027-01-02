import { isSmall, numberOf, pct, wholePercent } from '@/lib/stats/shapes'
import { ChartKind } from '@/lib/stats/tip'
import { shareCard } from '@/lib/stats/tip-cards'
import { MapKind, type MapOut } from '@/api/generated'
import { PixelMap } from '@/components/map/pixel-map'
import { Landmarks, RIFT_FLOOR } from '@/components/map/rift-marks'
import { MAP_IMAGE } from '@/components/shared/pictures/champion-icon'
import { Holds } from '@/components/shared/cards/holds'
import { Bento, Tile } from '@/components/shared/layout/bento'
import { Hero } from '@/components/shared/cards/hero'
import { usePick } from '@/hooks/address/use-pick'
import { usePageSearch } from '@/hooks/data/use-teams'
import { AREAS } from '@/lib/map/areas'
import { HeatLayer } from '@/components/map/heat/heat-layer'
import type { HeatPoint } from '@/lib/map/dots'
import { AreaShares } from './vision-areas'
import { VisionBeforeBlock } from './vision-before'
import { AREA_LABEL, type AreaRow, type Kind, shares, type Side } from './vision-data'
import { useVision, VisionFigures } from './vision-figures'
import { gamesOf, useCells } from './vision-cells'
import { VisionMap } from './vision-map'
import { Minutes } from './vision-time'
import { unitCount } from '@/lib/text/units'

const perGame = (n: number, games: number) => (n / Math.max(games, 1)).toFixed(1)

const CLEAR = 8

const areaCard = (r: AreaRow, noun: string, leagueGames: number) => ({
  ...shareCard(AREA_LABEL[r.area], r.rate, {
    unit: noun,
    sub: `Share of their ${noun}`,
  }),
  league: { value: wholePercent(r.league!), count: unitCount(leagueGames) },
  chart: {
    kind: ChartKind.bars,
    bars: [{ part: pct(r.rate), line: r.league }],
  },
})

type AreaHeroProps = {
  rows: AreaRow[]
  noun: string
  games: number
  leagueGames: number
  points: HeatPoint[]
}

function AreaHero({ rows, noun, games, leagueGames, points }: AreaHeroProps) {
  const byCount = rows
    .filter((r) => !isSmall(r.rate))
    .toSorted((a, b) => b.rate.count - a.rate.count)
  const [top] = byCount
  const gapOf = (r: AreaRow) => (r.league === undefined ? 0 : Math.round(pct(r.rate) - r.league))
  const wide = byCount.toSorted((a, b) => Math.abs(gapOf(b)) - Math.abs(gapOf(a)))[0]
  const line = () => {
    if (!top || !wide || Math.abs(gapOf(wide)) < CLEAR)
      return `Their ${noun} are spread like the league's.`
    const more = `${gapOf(wide) > 0 ? 'more' : 'fewer'} than the league`
    return wide === top
      ? `They have ${more} here.`
      : `In the ${AREA_LABEL[wide.area].toLowerCase()} they have ${more}.`
  }
  return (
    <Hero
      mark="ward"
      title={`Top area for ${noun}`}
      lead="The area of the map that holds the largest share."
      sub={`${unitCount(games)}. Areas are rough bands of the map.`}
      name={top ? AREA_LABEL[top.area] : 'Too few to say'}
      art={
        <span className="stage absolute inset-y-0 right-0 aspect-square h-full [mask-image:linear-gradient(to_right,transparent,black_40%)]">
          <PixelMap src={MAP_IMAGE} className={RIFT_FLOOR} />
          <HeatLayer points={points} />
          <Landmarks />
        </span>
      }
      stats={
        top && [
          {
            label: 'Their share',
            ...numberOf(top.rate, noun),
            league: top.league === undefined ? undefined : `league ${wholePercent(top.league)}`,
            tip: top.league === undefined ? undefined : areaCard(top, noun, leagueGames),
          },
          { label: 'A game', value: perGame(top.rate.count, games), sample: unitCount(games) },
        ]
      }
    >
      {line()}
    </Hero>
  )
}

type BodyProps = {
  m: MapOut
  kind: Kind
  side: Side
  note?: string
}

export function Body({ m, kind, side, note }: BodyProps) {
  const mine = shares(m.team, side)
  const lg = shares(m.league, side)
  const { games, leagueGames } = gamesOf(m, side)
  const rows: AreaRow[] = AREAS.map((a) => ({
    area: a,
    rate: mine.rate(a),
    league: lg.total ? (100 * lg.rate(a).count) / lg.total : undefined,
  }))
  const { area = null, phase } = usePageSearch()
  const { toggle: pickArea } = usePick('area')
  const { points } = useCells(m, side)
  const vision = useVision()
  const wards = kind.value === MapKind.wards
  return (
    <Bento page="maps">
      <Tile id="answer" span={8} tall narrow="row">
        <AreaHero
          key={`${kind.value}${side}${phase}`}
          rows={rows}
          noun={kind.noun}
          games={games}
          leagueGames={leagueGames}
          points={points}
        />
      </Tile>
      <Tile id="areas" span={4} tall narrow="row">
        <AreaShares rows={rows} noun={kind.noun} games={games} area={area} onArea={pickArea} />
      </Tile>
      <Tile id="map" span={12}>
        <VisionMap
          m={m}
          kind={kind}
          side={side}
          mark="ward"
          note={note}
          test={wards && <Holds kind="maps_wards" />}
        />
      </Tile>
      <Tile id="minutes" span={12}>
        <Minutes m={m} noun={kind.noun} phase={phase} />
      </Tile>
      <Tile id="vision" span={6}>
        {wards && vision && <VisionFigures o={vision} />}
      </Tile>
      <Tile id="before" span={6}>
        {wards && <VisionBeforeBlock rows={vision?.vision_before ?? []} />}
      </Tile>
    </Bento>
  )
}
