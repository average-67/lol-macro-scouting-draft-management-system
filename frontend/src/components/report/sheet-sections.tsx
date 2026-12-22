import { type ReactNode, useContext } from 'react'
import { LoadingArt } from '@/components/shared/champion-icon'
import type { Entry, PlanData } from '@/lib/report/adapters'
import { type BlockRow, entryRows } from '@/lib/report/csv'
import type { GlyphName } from '@/lib/game/glyphs'
import { Glyph } from '@/components/shared/glyph'
import { EditorCtx } from './dnd'
import { Tendencies, Tile, type TileLook, Tiles } from './report'
import { Ed, KeptTile, TileList } from './kept'

export type SheetBlock = {
  id: string
  title: string
  size?: number
  render: (d: PlanData) => ReactNode
  rows: (d: PlanData) => BlockRow[]
}

const drag = (e: Entry) => (e.champion ? { name: e.champion } : undefined)

const MARKS: Record<string, GlyphName> = {
  'obj:herald': 'herald',
  'obj:dragon': 'dragon',
  'obj:grubs': 'grubs',
  'obj:turret': 'turret',
  'obj:dragons': 'dragon',
  'eco:gd15': 'gold',
  'held:after_win_red:': 'sword',
  'held:vision:': 'ward',
  'held:wards_cleared:': 'ward',
}

const look = (e: Entry): TileLook => ({
  art: e.champion && <LoadingArt name={e.champion} />,
  icon: MARKS[e.key] && <Glyph name={MARKS[e.key]} />,
  ban: e.banned,
  label: e.label,
  name: e.name,
  sub: e.detail,
  value: e.value,
  rate: e.share,
  unit: e.unit ?? 'games',
  drag: drag(e),
})

type EntryTilesProps = { entries: Entry[] }

function EntryTiles({ entries }: EntryTilesProps) {
  return (
    <Tiles>
      {entries.map((e) => (
        <Tile key={e.key} k={e.key} {...look(e)} />
      ))}
    </Tiles>
  )
}

type SectionProps = { title: string; none: string; tall?: boolean; children?: ReactNode }

function Section({ title, none, tall, children }: SectionProps) {
  const editing = useContext(EditorCtx)?.editing
  if (!children && !editing) return null
  return (
    <div className={tall ? 'rp-block rp-tall' : 'rp-block'}>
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
  { size, tall }: { size?: number; tall?: boolean } = {},
): SheetBlock => ({
  id,
  title,
  size,
  render: (d) => (
    <Section title={title} none={none} tall={tall}>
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
        items={d.calls.map((e) => ({ ...look(e), label: e.label ?? '', rate: e.share! }))}
      />
    ),
    rows: (d) => entryRows(d.calls),
  },
  facts('lineup', 'The lineup', (d) => d.lineup, 'No lineup in this window.', { tall: true }),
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
  facts('series', 'Series state', (d) => d.series, 'No game of this series is on the draft board.'),
  facts(
    'objectives',
    'Objectives and gold',
    (d) => [...d.objectives, ...d.economy],
    'No objective numbers in this window.',
  ),
  facts(
    'head-to-head',
    'Head to head',
    (d) => d.headToHead,
    'Fewer than 2 meetings in this window.',
  ),
  facts('held', 'Calls that held up', (d) => d.held, 'No call held up its test in this window.'),
]
