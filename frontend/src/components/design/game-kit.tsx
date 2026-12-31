import type { Turret } from '@/api/generated'
import { FearlessStrip } from '@/components/draft/plan/draft-calls'
import { HeatLayer } from '@/components/map/heat/heat-layer'
import { HeatLegend } from '@/components/map/heat/heat-legend'
import { RiftMap } from '@/components/map/rift-marks'
import { TurretMap } from '@/components/objectives/turret-map'
import { Bento, Tile } from '@/components/shared/layout/bento'
import { ChampionIcon, Spells } from '@/components/shared/pictures/champion-icon'
import { ChampionPicture } from '@/components/shared/pictures/champion-picture'
import { HeatCell } from '@/components/shared/charts/heat-cell'
import { ItemIcon, ItemRow } from '@/components/shared/pictures/item-icon'
import { Part } from '@/components/shared/layout/block'
import { LevelTimes } from '@/components/shared/charts/level-times'
import { shareCard } from '@/lib/stats/tip-cards'
import { Table } from '@/components/ui/table'
import { ROWS } from './sample'
import { Spec, useSample, useSampleState } from './spec'

const ITEMS = [
  { item: 'Trinity Force', icon: 3078, share: [21, 48] },
  { item: "Rabadon's Deathcap", icon: 3089, share: [14, 48] },
  { item: 'Infinity Edge', icon: 3031, share: [9, 48] },
] as const
const SPOTS = [
  { u: 0.66, v: 0.7, w: 1 },
  { u: 0.7, v: 0.66, w: 0.8 },
  { u: 0.34, v: 0.3, w: 0.6 },
  { u: 0.5, v: 0.5, w: 0.35 },
]
const TURRETS = [
  ['top1', 31, 12],
  ['mid1', 27, 18],
  ['bot1', 36, 9],
  ['top2', 22, 8],
  ['mid2', 19, 11],
  ['bot2', 24, 6],
  ['top3', 12, 5],
  ['mid3', 14, 7],
  ['bot3', 5, 3],
] as const

const LEVELS = [
  { level: 6, league: 372, players: [355, 390] },
  { level: 11, league: 800, players: [790, 845] },
  { level: 16, league: 1390, players: [1335, 1440] },
] as const

function Heat() {
  const few = useSampleState() === 'few'
  return (
    <Spec
      mark="ward"
      title="Where are they, everywhere?"
      part="HeatLayer, HeatLegend"
      use="Many small counts. Bigger and deeper is more."
      needs
    >
      <HeatLegend most={few ? '3 games' : '12 games'} />
      <RiftMap skip={(m) => m.kind === 'baron' || m.kind === 'dragon'}>
        <HeatLayer points={SPOTS} max={1} radius={0.09} />
      </RiftMap>
    </Spec>
  )
}

function Turrets() {
  const of = useSample()
  const turrets: Turret[] = TURRETS.map(([turret, took, lost], i) => ({
    turret,
    took: of([took, 48]),
    lost: of([lost, 48]),
    league: { count: 190, total: 420 },
    clock_s: 800 + i * 95,
    league_clock_s: 830 + i * 95,
    lost_clock_s: 900 + i * 95,
  }))
  return (
    <Spec
      mark="sword"
      title="Where on the map?"
      part="RiftMap, TurretMap"
      use="Places first, numbers on top, seen from the team's own base."
      needs
    >
      <TurretMap turrets={turrets} />
    </Spec>
  )
}

function Champions() {
  const of = useSample()
  return (
    <Spec
      mark="crown"
      title="Champions and items"
      part="ChampionIcon, ChampionPicture, Spells, ItemIcon, ItemRow"
      use="Always with the name, or the name when you point at it."
    >
      <div className="grid gap-5">
        <ul className="flex flex-wrap gap-4 text-caption text-muted-foreground">
          <li className="grid justify-items-center gap-1">
            <ChampionIcon name="Ahri" size={64} />
            open
          </li>
          <li className="grid justify-items-center gap-1">
            <ChampionIcon name="Ahri" size={64} banned />
            banned
          </li>
          <li className="grid justify-items-center gap-1">
            <ChampionIcon name="Ahri" size={64} quiet />
            locked
          </li>
          <li className="grid justify-items-center gap-1">
            <ChampionPicture name="Jinx" of="cloud9" size={64} />
            opens
          </li>
        </ul>
        <Spells name="Ahri" size={40} />
        <span className="flex gap-2">
          {ITEMS.map((i) => (
            <ItemIcon key={i.item} item={i.item} icon={i.icon} />
          ))}
        </span>
        <ItemRow
          label="Example items"
          what="Built first."
          pickable
          items={ITEMS.map((i) => ({ item: i.item, icon: i.icon, rate: of(i.share) }))}
        />
      </div>
    </Spec>
  )
}

function Series() {
  const of = useSample()
  return (
    <Spec
      mark="sword"
      title="What changes from game to game?"
      part="FearlessStrip"
      use="Five games of a series, one row for each champion."
    >
      <Part title="Taken when open">
        <FearlessStrip
          of="cloud9"
          rows={ROWS.slice(0, 4).map((r) => ({
            champion: r.name,
            league: [30, 30, 28, 20, 10].map((n) => of([Math.round(n / 3), n])),
            total: r.own[0],
            team: [48, 40, 24, 12, 6].map((n) => of([Math.round((n * r.own[0]) / 48), n])),
          }))}
        />
      </Part>
    </Spec>
  )
}

function Levels() {
  const of = useSample()
  return (
    <Spec
      mark="level"
      title="Who levels early?"
      part="LevelTimes"
      use="Clocks, not shares. The league is the line in the middle, faster hangs to its left."
      needs
    >
      <LevelTimes
        label="Example level times"
        rows={['First player', 'Second player'].map((name, i) => ({
          key: name,
          name: <span className="font-medium">{name}</span>,
          levels: LEVELS.map(({ level, league, players }) => ({
            level,
            clock_s: players[i]!,
            league_clock_s: league,
            games: of([40, 48]),
          })),
        }))}
      />
    </Spec>
  )
}

function Pairs() {
  const of = useSample()
  const rows = ROWS.slice(0, 5)
  return (
    <Spec
      mark="support"
      title="How often together?"
      part="HeatCell"
      use="Small counts to scan by colour, one for each pair. An empty tile is zero."
    >
      <Table label="Example by pair">
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.name}>
              <th scope="row" className="text-left font-medium">
                {r.name}
              </th>
              {rows.map((c, j) => {
                const share = of([(i * 3 + j * 5) % 8, 24])
                return (
                  <td key={c.name}>
                    <HeatCell
                      share={share}
                      tip={shareCard(`${c.name} with ${r.name}`, share)}
                      depth={share.count / 8}
                    />
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </Table>
    </Spec>
  )
}

export const GameKit = () => (
  <Bento page="design-game">
    <Tile id="heat" span={4}>
      <Heat />
    </Tile>
    <Tile id="map" span={4}>
      <Turrets />
    </Tile>
    <Tile id="champions" span={4}>
      <Champions />
    </Tile>
    <Tile id="series" span={12}>
      <Series />
    </Tile>
    <Tile id="pairs" span={12}>
      <Pairs />
    </Tile>
    <Tile id="levels" span={12}>
      <Levels />
    </Tile>
  </Bento>
)
