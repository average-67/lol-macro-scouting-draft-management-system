import type { ReactNode } from 'react'
import { ChampionIcon } from '@/components/shared/champion-icon'
import type { Entry, PlanData } from '@/lib/report/adapters'
import { type BlockRow, entryRows } from '@/lib/report/csv'
import { makeRate } from '@/lib/stats/rate'
import { Plan, Tendencies, Tile, Tiles, Topic } from './report'
import { Ed } from './report-editor'
import type { Group } from '@/lib/report/report-store'

/**
 * The planner's block registry: a block is its id, title, the data it reads, how it draws and its rows for the spreadsheet.
 * Blocks read `PlanData` only (see `lib/report/adapters.ts`). The editor adds, hides, orders and edits them.
 */
export type SheetBlock = {
  id: string
  title: string
  group: Group
  /** The answer behind the block, for the data line. */
  reads: string
  render: (d: PlanData) => ReactNode
  rows: (d: PlanData) => BlockRow[]
}

const Champ = ({ name, banned }: { name: string; banned?: boolean }) => (
  <ChampionIcon name={name} size={44} banned={banned} />
)
const rateOf = (e: Entry) => e.share && e.unit && makeRate(e.share.count, e.share.total, e.unit)
const drag = (e: Entry) => (e.champion ? { name: e.champion } : undefined)

function Lineup({ entries }: { entries: Entry[] }) {
  return (
    <div className="rp-block">
      <Ed k="title" text="The lineup" as="h2" className="rp-h2" />
      {entries.length === 0 && (
        <Ed
          k="none"
          text="No lineup in this window."
          as="p"
          className="mt-3 text-muted-foreground"
        />
      )}
      <Tiles cols={5}>
        {entries.map((e) => (
          <Tile
            key={e.key}
            k={e.key}
            icon={e.champion ? <Champ name={e.champion} /> : null}
            label={e.label}
            name={e.name}
            sub={e.detail}
            rate={rateOf(e)}
            drag={drag(e)}
          />
        ))}
      </Tiles>
    </div>
  )
}

function BansAndPicks({ rows }: { rows: PlanData['rows'] }) {
  return (
    <Topic page title="Bans and picks">
      {rows.length > 0 ? (
        <Plan
          rows={rows.map((r) => ({
            title: r.title,
            children: (
              <Tiles>
                {r.entries.map((e) => (
                  <Tile
                    key={e.key}
                    k={e.key}
                    icon={<Champ name={e.name} banned={e.banned} />}
                    name={e.name}
                    rate={rateOf(e)}
                    drag={drag(e)}
                  />
                ))}
              </Tiles>
            ),
          }))}
        />
      ) : (
        <Ed
          k="none"
          text="Too few games in this window for their bans and picks."
          as="p"
          className="mt-3 text-muted-foreground"
        />
      )}
    </Topic>
  )
}

export const BLOCKS: SheetBlock[] = [
  {
    id: 'tendencies',
    title: 'Main calls',
    group: 'cover',
    reads: 'sheet: first bans, first picks, pools, bans against them',
    render: (d) => (
      <Tendencies
        items={d.calls.map((e) => ({
          icon: <Champ name={e.champion ?? e.name} banned={e.banned} />,
          label: e.label ?? '',
          name: e.name,
          rate: rateOf(e)!,
          drag: drag(e),
        }))}
      />
    ),
    rows: (d) => entryRows(d.calls),
  },
  {
    id: 'lineup',
    title: 'The lineup',
    group: 'cover',
    reads: 'sheet: players and their pools',
    render: (d) => <Lineup entries={d.lineup} />,
    rows: (d) => entryRows(d.lineup),
  },
  {
    id: 'plan',
    title: 'Bans and picks',
    group: 'later',
    reads: 'sheet: first bans, first picks, bans against them',
    render: (d) => <BansAndPicks rows={d.rows} />,
    rows: (d) =>
      d.rows.flatMap((r) =>
        entryRows(r.entries).map((x) => ({
          ...x,
          keys: [`row:${r.title}`, ...(x.keys ?? [])],
          detail: r.title,
        })),
      ),
  },
]
