import { type ReactNode, useContext } from 'react'
import { LoadingArt } from '@/components/shared/pictures/champion-icon'
import { type Entry, entryRows, type PlanData } from '@/lib/report/adapters'
import type { BlockRow } from '@/lib/report/csv'
import type { ReadyLayout } from '@/lib/report/layouts'
import type { GlyphName } from '@/lib/game/glyphs'
import { TONE } from '@/lib/game/tones'
import { Glyph } from '@/components/shared/pictures/glyph'
import { useLineup } from '@/hooks/data/use-lineup'
import { useLinks } from '@/hooks/address/use-links'
import { cn } from '@/lib/utils'
import { EditorCtx } from '@/components/report/editor/dnd'
import { Tile, type TileLook, Tiles } from './sheet-tiles'
import { Ed, KeptTile, SheetTitle, TileList } from '@/components/report/editor/kept'
import { keyRows } from '@/lib/report/key'
import { keyCards } from './key-art'
import { Keys, Notes } from './sheet-keys'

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
  'held:after_loss_first_pick:': 'sword',
  'held:vision:': 'ward',
  'held:wards_cleared:': 'ward',
}

const look = (e: Entry): TileLook => ({
  art: e.champion && <LoadingArt name={e.champion} />,
  icon: MARKS[e.key] && <Glyph name={MARKS[e.key]} />,
  tone: MARKS[e.key] && TONE[MARKS[e.key]],
  ban: e.banned,
  label: e.label,
  name: e.name,
  sub: e.detail,
  value: e.value,
  rate: e.share,
  unit: e.unit ?? 'games',
  drag: drag(e),
})

function useLinkedLook() {
  const links = useLinks()
  const { player } = useLineup()
  const editing = useContext(EditorCtx)?.editing
  return (e: Entry): TileLook => {
    const plain = look(e)
    if (!e.champion) return plain
    if (e.name === e.champion) return { ...plain, link: links.champion(e.champion) }
    const champion = e.detail === e.champion && !editing
    return {
      ...plain,
      link: player(e.name),
      sub: champion ? (
        <Ed k={`${e.key}:sub`} text={e.champion} go={links.champion(e.champion)} />
      ) : (
        e.detail
      ),
    }
  }
}

type EntryTilesProps = { entries: Entry[] }

function EntryTiles({ entries }: EntryTilesProps) {
  const linked = useLinkedLook()
  return (
    <Tiles>
      {entries.map((e) => (
        <Tile key={e.key} k={e.key} {...linked(e)} />
      ))}
    </Tiles>
  )
}

type SectionProps = { title: string; none: string; look?: string; children?: ReactNode }

function Section({ title, none, look, children }: SectionProps) {
  const editing = useContext(EditorCtx)?.editing
  if (!children && !editing) return null
  return (
    <div className={cn('rp-block', look)}>
      <SheetTitle text={title} />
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
          <KeptTile key={r.key} k={`row:${r.key}`} label={r.title}>
            <Ed k={`${r.key}:title`} text={r.title} as="h3" className="font-semibold" />
            <EntryTiles entries={r.entries} />
          </KeptTile>
        ))}
      </TileList>
    </ul>
  )
}

type Facts = {
  id: string
  title: string
  pick: (d: PlanData) => Entry[]
  none: string
  size?: number
  tall?: boolean
}

const facts = ({ id, title, pick, none, size, tall }: Facts): SheetBlock => ({
  id,
  title,
  size,
  render: (d) => (
    <Section title={title} none={none} look={tall ? 'rp-tall' : undefined}>
      {pick(d).length > 0 && <EntryTiles entries={pick(d)} />}
    </Section>
  ),
  rows: (d) => entryRows(pick(d)),
})

const KEYS = 'How to beat them'
const NOTES = 'Our plan'

export const BLOCKS: SheetBlock[] = [
  {
    id: 'keys',
    title: KEYS,
    render: (d) => <Keys title={KEYS} keys={keyCards(d.keys)} />,
    rows: (d) => keyRows(d.keys),
  },
  facts({
    id: 'lineup',
    title: 'The lineup',
    pick: (d) => d.lineup,
    none: 'No lineup in this window.',
    tall: true,
  }),
  {
    id: 'plan',
    title: 'Bans and picks',
    render: (d) => (
      <Section
        title="Bans and picks"
        none="Too few games in this window for their bans and picks."
        look="rp-flow"
      >
        {d.rows.length > 0 && <BansAndPicks rows={d.rows} />}
      </Section>
    ),
    rows: (d) =>
      d.rows.flatMap((r) =>
        entryRows(r.entries).map((x) => ({
          ...x,
          keys: [`row:${r.key}`, ...(x.keys ?? [])],
          detail: [{ k: `${r.key}:title`, text: r.title }],
        })),
      ),
  },
  facts({
    id: 'series',
    title: 'Series state',
    pick: (d) => d.series,
    none: 'No game of this series is on the draft board.',
  }),
  facts({
    id: 'objectives',
    title: 'Objectives and gold',
    pick: (d) => [...d.objectives, ...d.economy],
    none: 'No objective numbers in this window.',
  }),
  facts({
    id: 'head-to-head',
    title: 'Head to head',
    pick: (d) => d.headToHead,
    none: 'Fewer than 2 games against each other in this window.',
  }),
  facts({
    id: 'held',
    title: 'Tested calls',
    pick: (d) => d.held,
    none: 'No tested call for them in this window.',
  }),
  {
    id: 'notes',
    title: NOTES,
    render: () => <Notes title={NOTES} parts={['Draft', 'Early game', 'Fights and late game']} />,
    rows: () => [],
  },
]

export const LAYOUTS: ReadyLayout[] = [
  { id: 'full', label: 'Full report' },
  { id: 'page', label: 'One page', sections: ['keys', 'lineup', 'notes'] },
  { id: 'draft', label: 'Draft', sections: ['lineup', 'plan', 'series', 'head-to-head', 'notes'] },
]
