import { type ReactNode, useMemo, useState } from 'react'
import type { MapOut } from '@/api/generated'
import { MapLegend, MapPanel } from '@/components/map/map-explorer'
import { PlaceList } from '@/components/map/place-list'
import { Block, Note, Seg } from '@/components/shared/layout/block'
import { useTop } from '@/components/shared/layout/use-top'
import { withLeague } from '@/components/shared/pictures/league'
import { MAP_IMAGE } from '@/components/shared/pictures/champion-icon'
import { usePick } from '@/hooks/address/use-pick'
import { usePageSearch } from '@/hooks/data/use-teams'
import type { GlyphName } from '@/lib/game/glyphs'
import { areaOf } from '@/lib/map/areas'
import { fightPlaces, riftPlaces } from '@/lib/map/places'
import { countText } from '@/lib/stats/shapes'
import { KindIcon } from './kind-icon'
import { aGame, gamesOf, useFights } from './vision-cells'
import { FIGHT_MODES, type Kind, MODES, type Side } from './vision-data'
import { When } from './vision-time'

const LISTED = 8

type VisionMapProps = {
  m: MapOut
  kind: Kind
  side: Side
  mark: GlyphName
  controls?: ReactNode
  note?: string
  test?: ReactNode
}

export function VisionMap({ m, kind, side, mark, controls, note, test }: VisionMapProps) {
  const { area, cell, phase } = usePageSearch()
  const { against, asked, fights, mode, won, lost, own } = useFights(m, kind.value, side)
  const { toggle } = usePick('cell')
  const { setPick: setPhase } = usePick('phase')
  const { setPick: setMode } = usePick('view')
  const [hover, setHover] = useState<number | null>(null)
  const { games, leagueGames } = gamesOf(m, side)
  const { mine, league, max } = fights ? won : own
  const { grid } = m.team
  const beside = fights ? lost.mine : league
  const byId = useMemo(() => new Map(beside.map((c) => [c.id, c])), [beside])
  const out = (c: { u: number; v: number }) => !!area && areaOf(c.u, c.v, grid) !== area
  const places = fights
    ? fightPlaces(won.mine, lost.mine, { kills: won.league, deaths: lost.league }, (c) => !out(c))
    : riftPlaces(mine, league, (c) => !out(c))
  const pinned = cell === undefined ? null : Number(cell)
  const spotOf = (id: number | null) =>
    mine.find((c) => c.id === id) ?? (fights ? beside.find((c) => c.id === id) : undefined)
  const at = spotOf(hover ?? pinned)
  const atPin = spotOf(pinned)
  const active = at && riftPlaces([at])[0]?.name
  const topOf = (name?: string) => places.find((p) => p.name === name)?.top.id ?? null
  const { rows, toggle: more } = useTop('cells', places, LISTED)
  const { noun } = kind
  const icon = <KindIcon kind={kind.value} />
  return (
    <Block
      mark={mark}
      title={`Map of ${noun}`}
      sub={`${countText(mine.reduce((sum, c) => sum + c.count, 0))} ${noun} on a grid of ${grid} by ${grid} cells, drawn from their base on either side. A place takes the name of the nearest camp, pit or turret. Point at one for its numbers, press to pin it.`}
      lead={note}
      test={test}
      controls={
        <>
          <When m={m} phase={phase} onPhase={setPhase} />
          <Seg
            label="View"
            options={(against ? FIGHT_MODES : MODES).map(
              ([value, text]) => [value, withLeague(text)] as const,
            )}
            value={asked ? 'balance' : mode}
            onChange={(v) => setMode(v === 'density' ? undefined : v)}
          />
          {controls}
        </>
      }
    >
      <p className="mb-2">
        {fights
          ? 'Where they win fights and where they lose them: their kills against their deaths.'
          : kind.says}{' '}
        <span className="text-muted-foreground">
          {fights
            ? `${aGame(won.mine, games)} kills and ${aGame(lost.mine, games)} deaths a game`
            : withLeague(`${aGame(mine, games)} a game, league ${aGame(league, leagueGames)}`)}
        </span>
      </p>
      <div className="grid items-start gap-x-6 gap-y-4 @3xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          <MapLegend mode={mode} max={max} noun={noun} />
          <MapPanel
            image={MAP_IMAGE}
            alt={`Map of their ${noun}`}
            grid={grid}
            noun={noun}
            cells={mine}
            other={byId}
            games={games}
            mode={mode}
            max={max}
            places={places}
            icon={icon}
            active={active}
            hover={hover}
            pinned={pinned}
            dim={out}
            onHover={setHover}
            onPin={(id) => void toggle(String(id))}
          />
        </div>
        <div className="min-w-0">
          {places.length === 0 && <Note>None of their {noun} in the chosen part of the map.</Note>}
          <PlaceList
            places={rows}
            fights={fights}
            noun={noun}
            games={games}
            icon={icon}
            active={active}
            pinned={(atPin && riftPlaces([atPin])[0]?.name) ?? ''}
            onHover={(name) => setHover(topOf(name))}
            onPick={(name) => void toggle(String(topOf(name)))}
          />
          {more}
        </div>
      </div>
    </Block>
  )
}
