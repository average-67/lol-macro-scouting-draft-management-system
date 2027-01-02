import { type ReactNode, useMemo, useState } from 'react'
import type { MapOut } from '@/api/generated'
import {
  type Cell,
  cellsOf,
  heatRadius,
  heatWeight,
  MapLegend,
  MapPanel,
} from '@/components/map/map-explorer'
import { BarList } from '@/components/shared/charts/bars'
import { Block, Note, Seg } from '@/components/shared/layout/block'
import { useTop } from '@/components/shared/layout/use-top'
import { withLeague } from '@/components/shared/pictures/league'
import { MAP_IMAGE } from '@/components/shared/pictures/champion-icon'
import { usePick } from '@/hooks/address/use-pick'
import { usePageSearch } from '@/hooks/data/use-teams'
import type { GlyphName } from '@/lib/game/glyphs'
import { areaOf } from '@/lib/map/areas'
import { riftPlaces } from '@/lib/map/places'
import { countText } from '@/lib/stats/shapes'
import { unitCount } from '@/lib/text/units'
import { KindIcon } from './kind-icon'
import { type Kind, MODES, type Side } from './vision-data'
import { When } from './vision-time'

const LISTED = 8

export const gamesOf = (m: MapOut, side: Side) => ({
  games: side === 'all' ? m.team_games : m.team_side_games[side],
  leagueGames: side === 'all' ? m.league_games : m.league_side_games[side],
})

export function useCells(m: MapOut, side: Side) {
  const { games, leagueGames } = gamesOf(m, side)
  const mine = useMemo(() => cellsOf(m.team, games, side), [m, games, side])
  const league = useMemo(() => cellsOf(m.league, leagueGames, side), [m, leagueGames, side])
  const max = Math.max(0.001, ...[...mine, ...league].map((c) => c.perGame))
  const points = useMemo(
    () => mine.map((c) => ({ u: c.u, v: c.v, w: heatWeight(c.perGame, max) })),
    [mine, max],
  )
  return { mine, league, max, points, radius: heatRadius(m.team.grid) }
}

const aGame = (cells: Cell[], games: number) =>
  (cells.reduce((sum, c) => sum + c.count, 0) / Math.max(games, 1)).toFixed(1)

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
  const { area, cell, view: mode = 'density', phase } = usePageSearch()
  const { toggle } = usePick('cell')
  const { setPick: setPhase } = usePick('phase')
  const { setPick: setMode } = usePick('view')
  const [hover, setHover] = useState<number | null>(null)
  const { games, leagueGames } = gamesOf(m, side)
  const { mine, league, max } = useCells(m, side)
  const { grid } = m.team
  const byId = useMemo(() => new Map(league.map((c) => [c.id, c])), [league])
  const out = (c: { u: number; v: number }) => !!area && areaOf(c.u, c.v, grid) !== area
  const places = riftPlaces(mine, league, (c) => !out(c))
  const pinned = cell === undefined ? null : Number(cell)
  const at = mine.find((c) => c.id === (hover ?? pinned))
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
            options={MODES.map(([value, text]) => [value, withLeague(text)] as const)}
            value={mode}
            onChange={(v) => setMode(v === 'density' ? undefined : v)}
          />
          {controls}
        </>
      }
    >
      <p className="mb-2">
        {kind.says}{' '}
        <span className="text-muted-foreground">
          {withLeague(`${aGame(mine, games)} a game, league ${aGame(league, leagueGames)}`)}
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
          <BarList
            stacked
            label="Places"
            unit={noun}
            hl={active}
            pinned={riftPlaces(mine.filter((c) => c.id === pinned))[0]?.name ?? ''}
            onHover={(name) => setHover(topOf(name))}
            onPick={(name) => void toggle(String(topOf(name)))}
            items={rows.map(({ name, share, league: theirs }) => ({
              key: name,
              name,
              label: name,
              icon: (
                <span className="grid size-7 place-items-center rounded-sm bg-primary text-primary-foreground [&>svg]:size-4.5">
                  {icon}
                </span>
              ),
              share,
              ref: theirs,
              note: `${(share.count / Math.max(games, 1)).toFixed(2)} a game, ${unitCount(games)}`,
            }))}
          />
          {more}
        </div>
      </div>
    </Block>
  )
}
