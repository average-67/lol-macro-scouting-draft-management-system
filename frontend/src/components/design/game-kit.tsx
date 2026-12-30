import type { Turret } from '@/api/generated'
import { FearlessStrip } from '@/components/draft/draft-calls'
import { HeatLayer } from '@/components/map/heat-layer'
import { HeatLegend } from '@/components/map/heat-legend'
import { RiftMap } from '@/components/map/rift-marks'
import { TurretMap } from '@/components/objectives/turret-map'
import { Bento, Tile } from '@/components/shared/bento'
import { ChampionIcon, Spells } from '@/components/shared/champion-icon'
import { ChampionPicture } from '@/components/shared/champion-picture'
import { ItemIcon, ItemRow } from '@/components/shared/item-icon'
import { Part } from '@/components/shared/layout'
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
            <ChampionIcon name="Ahri" size={56} />
            open
          </li>
          <li className="grid justify-items-center gap-1">
            <ChampionIcon name="Ahri" size={56} banned />
            banned
          </li>
          <li className="grid justify-items-center gap-1">
            <ChampionIcon name="Ahri" size={56} quiet />
            locked
          </li>
          <li className="grid justify-items-center gap-1">
            <ChampionPicture name="Jinx" of="cloud9" size={56} />
            opens
          </li>
        </ul>
        <Spells name="Ahri" size={36} />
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

/** The parts only this game has. */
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
  </Bento>
)
