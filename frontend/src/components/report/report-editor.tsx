import { DndContext, DragOverlay } from '@dnd-kit/core'
import { Pencil, RotateCcw } from 'lucide-react'
import {
  type ElementType,
  type ReactNode,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { createPortal, flushSync } from 'react-dom'
import {
  type Draft,
  type Group,
  draftKey as makeDraftKey,
  loadDraft,
  reconcile,
  saveDraft,
  useEditMode,
} from '@/lib/report/report-store'
import { Tip } from '@/components/shared/hint'
import { cn } from '@/lib/utils'
import { Board } from './board'
import {
  collide,
  drop,
  EditorCtx,
  keyboardSlots,
  OrderCtx,
  SectionCtx,
  spot,
  type Api,
  type BoardDef,
  type Entity,
  type MapChoice,
  type SectionDef,
  type Spot,
  announcements,
  screenReaderInstructions,
  useDragSensors,
} from './dnd'
import { MapDrop } from './map-drop'
import { OwnView, Editable } from './own-blocks'
import { Panel } from './panel'
import { usePageOverflow } from './page-overflow'

export { draftKey } from '@/lib/report/report-store'
export { useKept } from './dnd'
export { DragChip, Kept, KeptTile, PickBox, TileList } from './tiles'

export function EditToggle() {
  const editing = useEditMode((s) => s.editing)
  const set = useEditMode((s) => s.set)
  const flip = () => set(!editing)
  const toggle = () =>
    'startViewTransition' in document && !matchMedia('(prefers-reduced-motion: reduce)').matches
      ? document.startViewTransition(() => flushSync(flip))
      : flip()
  return (
    <button
      type="button"
      aria-pressed={editing}
      onClick={toggle}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md border border-input px-3 py-1 text-label focus-visible:outline-2 focus-visible:outline-ring',
        editing ? 'bg-secondary font-medium text-foreground' : 'text-foreground row-live',
      )}
    >
      <Pencil className="size-3.5" aria-hidden />
      {editing ? 'Done editing' : 'Edit report'}
    </button>
  )
}

export function Ed({
  k,
  text,
  as = 'span',
  className,
}: {
  k: string
  text: string
  as?: ElementType
  className?: string
}) {
  const ed = useContext(EditorCtx)
  const sec = useContext(SectionCtx)
  const id = `${sec}/${k}`
  const value = ed?.draft.text[id] ?? text
  const Tag = as
  if (!ed?.editing) return <Tag className={className}>{value}</Tag>
  const edited = id in ed.draft.text
  return (
    <>
      <Editable
        as={Tag}
        value={value}
        className={cn(className, edited && 'ed-edited')}
        label={`Edit text: ${text.slice(0, 40)}`}
        onCommit={(v) => ed.setText(id, v, text)}
      />
      {edited && (
        <Tip tip={`Data text: ${text}`}>
          <button type="button" className="ed-reset no-print" onClick={() => ed.setText(id)}>
            <RotateCcw className="size-3" aria-hidden /> reset to data
          </button>
        </Tip>
      )}
    </>
  )
}

export function Sections({ group }: { group: Group }) {
  const ed = useContext(EditorCtx)
  const { order, defs } = useContext(OrderCtx)
  if (!ed) return null
  return order(group).map((id) => {
    const hidden = ed.draft.hidden.includes(id)
    if (hidden && !ed.editing) return null
    const own = ed.draft.own[id]
    return (
      <SectionCtx.Provider key={id} value={id}>
        <div className={cn('ed-sec', ed.editing && 'ed-on', hidden && 'ed-off')}>
          {own ? (
            <OwnView id={id} b={own} BoardView={Board} MapDropView={MapDrop} />
          ) : (
            defs[id]?.render()
          )}
        </div>
      </SectionCtx.Provider>
    )
  })
}

type Props = {
  game: string
  team: string
  opponent: string
  window?: string
  sections: SectionDef[]
  pool?: Entity[]
  poolLabel?: string
  maps?: MapChoice[]
  board?: BoardDef
  children: ReactNode
}

export function ReportEditor(props: Props) {
  const key = makeDraftKey(props.game, props.team, props.opponent, props.window)
  return <Inner key={key} storeKey={key} {...props} />
}

function Inner({
  storeKey,
  game,
  sections,
  pool = [],
  poolLabel = 'items',
  maps,
  board,
  children,
}: Props & { storeKey: string }) {
  const editing = useEditMode((s) => s.editing)
  const [draft, setDraft] = useState(() => loadDraft(storeKey))
  const [said, say] = useState('')
  const [saved, keep] = useState(true)
  const [moving, setMoving] = useState<Spot | null>(null)
  const [picked, pick] = useState('')
  const latest = useRef(draft)
  const layout = useRef<HTMLDivElement>(null)
  const pages = usePageOverflow(layout, editing)
  const sensors = useDragSensors(keyboardSlots)
  useLayoutEffect(() => () => useEditMode.getState().set(false), [])

  const update = (fn: (d: Draft) => Draft) => {
    latest.current = fn(latest.current)
    setDraft(latest.current)
    keep(saveDraft(storeKey, latest.current))
  }
  const defs = Object.fromEntries(sections.map((s) => [s.id, s]))
  const order = (g: Group) =>
    reconcile(
      draft[g],
      sections.filter((s) => s.group === g).map((s) => s.id),
      draft.own,
    )
  const icons = [...pool, ...(board?.entity ?? []), ...(board?.map ?? [])]

  const api: Api = {
    editing,
    draft,
    update,
    say,
    saved,
    keep,
    pool,
    maps,
    board,
    picked,
    pick,
    setText: (id, value, orig) =>
      update((d) => {
        const text = { ...d.text }
        if (value === undefined || value === orig) delete text[id]
        else text[id] = value
        return { ...d, text }
      }),
    toggleItem: (section, k) =>
      update((d) => {
        const cur = d.off[section] ?? []
        return {
          ...d,
          off: { ...d.off, [section]: cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k] },
        }
      }),
  }
  const ghost = moving && 'name' in moving ? moving.name : undefined
  return (
    <EditorCtx.Provider value={api}>
      <OrderCtx.Provider value={{ order, defs }}>
        <DndContext
          sensors={sensors}
          collisionDetection={collide}
          onDragStart={({ active }) => setMoving(spot(active) ?? null)}
          onDragCancel={() => setMoving(null)}
          onDragEnd={(e) => {
            setMoving(null)
            drop({ draft: () => latest.current, update, say }, e)
          }}
          accessibility={{ announcements, screenReaderInstructions }}
        >
          <div ref={layout} className="ed-layout" data-editing={editing || undefined}>
            {editing && (
              <Panel
                game={game}
                sections={sections}
                poolLabel={poolLabel}
                hasMaps={!!maps?.length}
                board={board}
                pages={pages}
              />
            )}
            {children}
          </div>
          {createPortal(
            <DragOverlay dropAnimation={null}>
              {moving && (
                <div className="ed-ghost">
                  {icons.find((e) => e.name === ghost)?.icon}
                  <span>{ghost ?? moving.label}</span>
                </div>
              )}
            </DragOverlay>,
            document.body,
          )}
        </DndContext>
        <p className="ed-said sr-only" role="status" aria-live="polite">
          {said}
        </p>
      </OrderCtx.Provider>
    </EditorCtx.Provider>
  )
}

export type { SectionDef, Entity, MapChoice, BoardDef } from './dnd'
