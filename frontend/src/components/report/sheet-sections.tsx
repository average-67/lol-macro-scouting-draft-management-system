import type { ReactNode } from 'react'
import { ChampionIcon } from '@/components/shared/champion-icon'
import type { Entry, PlanData } from '@/lib/report/adapters'
import { type BlockRow, entryRows } from '@/lib/report/csv'
import { COLS } from '@/lib/report/report-store'
import { Share } from '@/components/shared/share'
import { Tendencies, Tile, Tiles } from './report'
import { Ed, KeptTile, TileList } from './kept'

export type SheetBlock = {
  id: string
  title: string
  size?: number
  render: (d: PlanData) => ReactNode
  rows: (d: PlanData) => BlockRow[]
}

const Champ = ({ name, banned }: { name: string; banned?: boolean }) => (
  <ChampionIcon name={name} size={44} banned={banned} />
)
const drag = (e: Entry) => (e.champion ? { name: e.champion } : undefined)

type EntryTilesProps = { entries: Entry[] }

function EntryTiles({ entries }: EntryTilesProps) {
  return (
    <Tiles>
      {entries.map((e) => (
        <Tile
          key={e.key}
          k={e.key}
          icon={e.champion ? <Champ name={e.champion} banned={e.banned} /> : null}
          label={e.label}
          name={e.name}
          sub={
            e.mean && e.share ? (
              <>
                <span className="block font-semibold text-balance text-foreground">{e.value}</span>
                <Share share={e.share} unit="games" className="whitespace-normal" />
              </>
            ) : (
              (e.value ?? e.detail)
            )
          }
          rate={e.mean ? undefined : e.share}
          unit={e.unit ?? 'games'}
          drag={drag(e)}
        />
      ))}
    </Tiles>
  )
}

type SectionProps = { title: string; none: string; children?: ReactNode }

function Section({ title, none, children }: SectionProps) {
  return (
    <div className="rp-block">
      <Ed k="title" text={title} as="h2" className="rp-h2" />
      {children || <Ed k="none" text={none} as="p" className="mt-3 text-muted-foreground" />}
    </div>
  )
}

type BansAndPicksProps = { rows: PlanData['rows'] }

function BansAndPicks({ rows }: BansAndPicksProps) {
  return (
    <ul className="mt-3 grid gap-4">
      <TileList>
        {rows.map((r) => (
          <KeptTile key={r.title} k={`row:${r.title}`} label={r.title}>
            <Ed k={`${r.title}:title`} text={r.title} as="h3" className="font-semibold" />
            <EntryTiles entries={r.entries} />
          </KeptTile>
        ))}
      </TileList>
    </ul>
  )
}

const facts = (
  id: string,
  title: string,
  pick: (d: PlanData) => Entry[],
  none: string,
  size?: number,
): SheetBlock => ({
  id,
  title,
  size,
  render: (d) => (
    <Section title={title} none={none}>
      {pick(d).length > 0 && <EntryTiles entries={pick(d)} />}
    </Section>
  ),
  rows: (d) => entryRows(pick(d)),
})

export const BLOCKS: SheetBlock[] = [
  {
    id: 'tendencies',
    title: 'Main calls',
    render: (d) => (
      <Tendencies
        items={d.calls.map((e) => ({
          icon: <Champ name={e.champion ?? e.name} banned={e.banned} />,
          label: e.label ?? '',
          name: e.name,
          rate: e.share!,
          unit: 'games',
          drag: drag(e),
        }))}
      />
    ),
    rows: (d) => entryRows(d.calls),
  },
  facts('lineup', 'The lineup', (d) => d.lineup, 'No lineup in this window.'),
  {
    id: 'plan',
    title: 'Bans and picks',
    render: (d) => (
      <Section title="Bans and picks" none="Too few games in this window for their bans and picks.">
        {d.rows.length > 0 && <BansAndPicks rows={d.rows} />}
      </Section>
    ),
    rows: (d) =>
      d.rows.flatMap((r) =>
        entryRows(r.entries).map((x) => ({
          ...x,
          keys: [`row:${r.title}`, ...(x.keys ?? [])],
          detail: [{ k: `${r.title}:title`, text: r.title }],
        })),
      ),
  },
  facts(
    'series',
    'Series state',
    (d) => d.series,
    'No series set up on the draft board.',
    COLS / 2,
  ),
  facts('economy', 'Economy', (d) => d.economy, 'No gold numbers in this window.', COLS / 2),
  facts('objectives', 'Objectives', (d) => d.objectives, 'No objective numbers in this window.'),
  facts(
    'head-to-head',
    'Head to head',
    (d) => d.headToHead,
    'Fewer than 2 meetings in this window.',
  ),
  facts('held', 'Calls that held up', (d) => d.held, 'No call held up its test in this window.'),
]
