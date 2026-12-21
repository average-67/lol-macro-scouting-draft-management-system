import { useDraggable } from '@dnd-kit/core'
import { Plus, RotateCcw, Trash2 } from 'lucide-react'
import { useContext, useRef, useState } from 'react'
import { type Group, type OwnBlock, emptyDraft, insertAfter } from '@/lib/report/report-store'
import { capitalise } from '@/lib/text/format'
import { Tip } from '@/components/shared/hint'
import { cn } from '@/lib/utils'
import { Select } from '@/components/filters/filter-panel'
import { Outline } from './outline'
import { useTemplates } from './use-templates'
import { EditorCtx, OrderCtx, type BoardDef, type Entity, type SectionDef, type Spot } from './dnd'

function Tray({ label, hasMaps }: { label: string; hasMaps: boolean }) {
  const ed = useContext(EditorCtx)!
  const [q, setQ] = useState('')
  const t = q.trim().toLowerCase()
  const seen = new Set<string>()
  const all = [...ed.pool, ...(ed.board?.entity ?? [])].filter(
    (e) => !seen.has(e.name) && seen.add(e.name),
  )
  const shown = t
    ? all.filter((e) => e.name.toLowerCase().includes(t))
    : ed.pool.length
      ? ed.pool
      : all
  const Label = capitalise(label)
  return (
    <section aria-label={`${Label} to drag`}>
      <h3 className="ed-h">{Label} to drag</h3>
      <p className="ed-help">
        Their pool first; search for any other. Drag one onto a board row
        {hasMaps ? ' or a map, or tap it and then tap a map' : ''}. Keyboard: Space picks it up, the
        arrows move it, Space drops it.
      </p>
      <input
        type="search"
        className="ed-field mb-1.5 w-full"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={`Search ${label}`}
        aria-label={`Search ${label}`}
      />
      <ul className="ed-tray">
        {shown.map((e) => (
          <TrayItem key={e.name} e={e} />
        ))}
      </ul>
      {shown.length === 0 && (
        <p className="ed-help">
          No {label} match "{q}".
        </p>
      )}
    </section>
  )
}

function TrayItem({ e }: { e: Entity }) {
  const ed = useContext(EditorCtx)!
  const d = useDraggable({
    id: `tray:${e.name}`,
    data: { type: 'copy', label: e.name, name: e.name, kind: 'entity' } satisfies Spot,
  })
  const on = ed.picked === e.name
  return (
    <li>
      <Tip tip={e.name}>
        <button
          type="button"
          ref={d.setNodeRef}
          className={cn('ed-tray-item', d.isDragging && 'ed-dragging')}
          aria-label={e.name}
          {...d.attributes}
          aria-pressed={on}
          {...d.listeners}
          onClick={() => {
            ed.pick(on ? '' : e.name)
            ed.say(on ? `${e.name} put back.` : `${e.name} picked: tap a map to place it.`)
          }}
        >
          {e.icon}
        </button>
      </Tip>
    </li>
  )
}

function AddBlock({
  titleOf,
  poolLabel,
  hasMaps,
  board,
}: {
  titleOf: (id: string) => string
  poolLabel: string
  hasMaps: boolean
  board?: BoardDef
}) {
  const { update } = useContext(EditorCtx)!
  const { order } = useContext(OrderCtx)
  const [after, setAfter] = useState('')
  const all = [...order('cover'), ...order('later')]
  const add = (kind: OwnBlock['kind']) => {
    const id = `own-${crypto.randomUUID().slice(0, 8)}`
    const group: Group = after && order('cover').includes(after) ? 'cover' : 'later'
    const title = {
      note: 'Notes',
      list: `Our ${poolLabel}`,
      map: 'Map',
      check: 'Checklist',
      board: board?.title ?? 'Plan',
    }[kind]
    const rows =
      kind === 'board' ? board?.rows.map((r) => ({ ...r, items: [...r.items] })) : undefined
    update((d) => ({
      ...d,
      [group]: insertAfter(order(group), after || undefined, id),
      own: { ...d.own, [id]: { kind, title, text: '', items: [], map: '', ...(rows && { rows }) } },
    }))
    setAfter(id)
  }
  return (
    <section aria-label="Add block">
      <h3 className="ed-h">Add block</h3>
      <label className="ed-line">
        <span>After</span>
        <Select
          label="After"
          value={after}
          any="End of the report"
          options={all.map((id) => ({ value: id, label: titleOf(id) }))}
          onChange={setAfter}
        />
      </label>
      <div className="ed-btns">
        <button type="button" className="ed-btn" onClick={() => add('note')}>
          <Plus className="size-3.5" aria-hidden /> Note
        </button>
        <button type="button" className="ed-btn" onClick={() => add('list')}>
          <Plus className="size-3.5" aria-hidden /> List of {poolLabel}
        </button>
        <button type="button" className="ed-btn" onClick={() => add('check')}>
          <Plus className="size-3.5" aria-hidden /> Checklist
        </button>
        {hasMaps && (
          <button type="button" className="ed-btn" onClick={() => add('map')}>
            <Plus className="size-3.5" aria-hidden /> Map
          </button>
        )}
        {board && (
          <button type="button" className="ed-btn" onClick={() => add('board')}>
            <Plus className="size-3.5" aria-hidden /> {board.title}
          </button>
        )}
      </div>
    </section>
  )
}

function Templates({ game }: { game: string }) {
  const ed = useContext(EditorCtx)!
  const { order } = useContext(OrderCtx)
  const heading = useRef<HTMLHeadingElement>(null)
  const { templates, kept, name, setName, save, apply, remove, undoApply, applied } = useTemplates({
    game,
    draft: ed.draft,
    update: ed.update,
    say: ed.say,
    order,
  })
  return (
    <section aria-label="Templates">
      <h3 className="ed-h" tabIndex={-1} ref={heading}>
        Templates
      </h3>
      <p className="ed-help">
        A template keeps sections, order, own blocks and kept items, not edited text.
      </p>
      <form
        className="ed-line"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <input
          className="ed-field min-w-0 flex-1"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Template name"
          aria-label="Template name"
        />
        <button type="submit" className="ed-btn">
          Save current
        </button>
      </form>
      <ul>
        {templates.map((t) => (
          <li key={t.name} className="ed-row">
            <span className="ed-title">{t.name}</span>
            <button type="button" className="ed-btn" onClick={() => apply(t)}>
              Apply
            </button>
            <button
              type="button"
              className="ed-icon"
              aria-label={`Delete template ${t.name}`}
              onClick={() => remove(t)}
            >
              <Trash2 className="size-3.5" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      {applied && (
        <p className="ed-help">
          Template {applied} replaced your sections, notes and boards.{' '}
          <button
            type="button"
            className="ed-btn ed-undo"
            onClick={() => {
              undoApply()
              heading.current?.focus()
            }}
          >
            Undo
          </button>
        </p>
      )}
      {!kept && (
        <p className="ed-overflow" role="alert">
          Templates are not saved: this browser's storage is full or blocked. They stay until you
          close this page.
        </p>
      )}
      {templates.length === 0 && <p className="ed-help">No template saved yet.</p>}
    </section>
  )
}

export function Panel({
  game,
  sections,
  poolLabel,
  hasMaps,
  board,
  pages,
}: {
  game: string
  sections: SectionDef[]
  poolLabel: string
  hasMaps: boolean
  board?: BoardDef
  pages: { name: string; mm: number }[]
}) {
  const ed = useContext(EditorCtx)!
  const titleOf = (id: string) =>
    sections.find((s) => s.id === id)?.title ?? ed.draft.own[id]?.title ?? id
  return (
    <aside className="ed-panel no-print" aria-label="Report editor">
      <h2 className="ed-title-lg">Edit report</h2>
      <p className="ed-help">
        Click a sentence on the page to change it; its x/n stays. Drag a section by its grip or use
        the arrows to reorder. Your draft is saved in this browser for this team, opponent and
        window.
      </p>
      {!ed.saved && (
        <p className="ed-overflow" role="alert">
          Your draft is not saved: this browser's storage is full or blocked. What you change stays
          on this page until you close it. Print or save the report before you leave.
        </p>
      )}
      {pages.map((p) => (
        <p key={p.name} className="ed-overflow" role="status">
          {p.name} runs about {p.mm} mm past two printed pages, so the rest prints on another page.
          Hide an item or move a block to fix it.
        </p>
      ))}
      <Outline titleOf={titleOf} />
      <Tray label={poolLabel} hasMaps={hasMaps} />
      <AddBlock titleOf={titleOf} poolLabel={poolLabel} hasMaps={hasMaps} board={board} />
      <Templates game={game} />
      <button
        type="button"
        className="ed-btn"
        onClick={() => {
          if (
            confirm(
              'Reset all: sections, order, own blocks, kept items and edited text go back to the data version?',
            )
          )
            ed.update(() => emptyDraft())
        }}
      >
        <RotateCcw className="size-3.5" aria-hidden /> Reset all
      </button>
    </aside>
  )
}
