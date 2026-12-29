import { useState } from 'react'
import { FearlessStrip } from '@/components/draft/draft-calls'
import { LinePlot } from '@/components/economy/line-plot'
import { RiftMap } from '@/components/map/rift-marks'
import { Bento, Tile } from '@/components/shared/bento'
import { ChampionIcon, Spells } from '@/components/shared/champion-icon'
import { HeatCell } from '@/components/shared/heat-cell'
import { ItemRow } from '@/components/shared/item-icon'
import { Part, Seg } from '@/components/shared/layout'
import { Table, TableBody, TableCell, TableRow } from '@/components/ui/table'
import { gamesLine, tip } from '@/lib/stats/tip'
import { pct } from '@/lib/stats/shapes'
import { signedText } from '@/lib/text/units'
import { picture, ROWS } from './sample'
import { Spec, useSample } from './spec'

const ITEMS = [
  { item: 'Trinity Force', icon: 3078, share: [21, 48] },
  { item: "Rabadon's Deathcap", icon: 3089, share: [14, 48] },
  { item: 'Infinity Edge', icon: 3031, share: [9, 48] },
] as const
const PLACES = [
  { name: 'Dragon', x: 66, y: 70, share: [31, 48] },
  { name: 'Baron', x: 34, y: 30, share: [18, 48] },
  { name: 'Mid', x: 50, y: 50, share: [9, 48] },
] as const

const GOLD = [
  { label: '10 min', own: 180, league: -20, share: [48, 48] },
  { label: '15 min', own: 640, league: 40, share: [47, 48] },
  { label: '20 min', own: 1250, league: 90, share: [41, 48] },
] as const

/** The parts only this game has. */
export function GameKit() {
  const of = useSample()
  const [place, setPlace] = useState<string>(PLACES[0].name)
  return (
    <Bento page="design-game">
      <Tile id="heat" span={7}>
        <Spec
          mark="sword"
          title="Where is it high?"
          part="HeatCell"
          use="A table to scan by colour."
        >
          <Table label="Example by game">
            <TableBody>
              {ROWS.slice(0, 4).map((r) => (
                <TableRow key={r.name}>
                  <TableCell>
                    <span className="flex items-center gap-2">
                      {picture(r.name, 28)}
                      {r.name}
                    </span>
                  </TableCell>
                  {[1, 0.7, 0.4, 0.2].map((part) => {
                    const share = of([Math.round(r.own[0] * part), r.own[1]])
                    return (
                      <TableCell key={part}>
                        <HeatCell share={share} depth={part} tip={tip(r.name, gamesLine(share))} />
                      </TableCell>
                    )
                  })}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Spec>
      </Tile>
      <Tile id="map" span={5} tall>
        <Spec
          mark="ward"
          title="Where on the map?"
          part="RiftMap"
          use="Places first, numbers on top. A list beside it lights the same place."
        >
          <Seg
            label="Place"
            value={place}
            onChange={setPlace}
            options={PLACES.map((p) => [p.name, p.name] as const)}
          />
          <RiftMap skip={(m) => m.kind === 'baron' || m.kind === 'dragon'} className="mt-3">
            {PLACES.map((p) => {
              const share = of(p.share)
              return (
                <button
                  key={p.name}
                  type="button"
                  aria-pressed={p.name === place}
                  data-tip={tip(p.name, gamesLine(share))}
                  onClick={() => setPlace(p.name)}
                  className="absolute grid size-11 -translate-1/2 place-items-center rounded-full bg-brand/40 text-caption font-bold ring-foreground hover:bg-brand/70 focus-visible:ring-2 aria-pressed:ring-2"
                  style={{ left: `${p.x}%`, top: `${p.y}%` }}
                >
                  {share.total < 8 ? `${share.count}/${share.total}` : `${Math.round(pct(share))}%`}
                </button>
              )
            })}
          </RiftMap>
        </Spec>
      </Tile>
      <Tile id="line" span={7}>
        <Spec
          mark="gold"
          title="How does it grow?"
          part="LinePlot"
          use="One measure at a few moments, against the league."
        >
          <LinePlot
            label="Gold lead by minute"
            names={['Team', 'League']}
            points={GOLD.map((g) => ({ ...g, games: of(g.share) }))}
            format={signedText}
          />
        </Spec>
      </Tile>
      <Tile id="champions" span={5}>
        <Spec
          mark="crown"
          title="Champions and items"
          part="ChampionIcon, Spells, ItemRow"
          use="Always with the name, or the name on hover."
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
            </ul>
            <Spells name="Ahri" size={36} />
            <ItemRow
              label="Example items"
              what="Built first."
              items={ITEMS.map((i) => ({ item: i.item, icon: i.icon, rate: of(i.share) }))}
            />
          </div>
        </Spec>
      </Tile>
      <Tile id="series" span={12}>
        <Spec
          mark="sword"
          title="What changes from game to game?"
          part="FearlessStrip"
          use="Five games of a series, one row for each champion."
        >
          <Part title="Taken when open">
            <FearlessStrip
              rows={ROWS.slice(0, 4).map((r) => ({
                champion: r.name,
                league: [],
                total: r.own[0],
                team: [48, 40, 24, 12, 6].map((n) => of([Math.round((n * r.own[0]) / 48), n])),
              }))}
            />
          </Part>
        </Spec>
      </Tile>
    </Bento>
  )
}
