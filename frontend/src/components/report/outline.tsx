import { closestCenter, DndContext, type DragEndEvent } from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS as Css } from '@dnd-kit/utilities'
import { ChevronDown, ChevronUp, GripVertical, RotateCcw, Trash2 } from 'lucide-react'
import { type ReactNode, useContext } from 'react'
import {
  type Group,
  type OwnBlock,
  dropSection,
  moveAcross,
  moveBy,
} from '@/lib/report/report-store'
import { Tip } from '@/components/shared/hint'
import { cn } from '@/lib/utils'
import {
  EditorCtx,
  OrderCtx,
  screenReaderInstructions,
  sectionAnnouncements,
  useDragSensors,
} from './dnd'

function SectionRow({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  const s = useSortable({ id })
  return (
    <li
      ref={s.setNodeRef}
      style={{ transform: Css.Translate.toString(s.transform), transition: s.transition }}
      className={cn('ed-row', s.isDragging && 'ed-lifted')}
    >
      <button
        type="button"
        ref={s.setActivatorNodeRef}
        className="ed-icon ed-handle"
        aria-label={`Drag ${title}`}
        {...s.attributes}
        {...s.listeners}
      >
        <GripVertical className="size-3.5" aria-hidden />
      </button>
      {children}
    </li>
  )
}

const KIND: Record<OwnBlock['kind'], string> = {
  note: 'Note',
  list: 'List',
  map: 'Map',
  check: 'Checklist',
  board: 'Board',
}

type Place = (id: string, lists: { cover: string[]; later: string[] }) => void

function SectionGroup({
  g,
  heading,
  titleOf,
  sayPlace,
}: {
  g: Group
  heading: string
  titleOf: (id: string) => string
  sayPlace: Place
}) {
  const { draft, update } = useContext(EditorCtx)!
  const { order } = useContext(OrderCtx)
  const reset = (id: string) =>
    update((d) => {
      const off = { ...d.off }
      delete off[id]
      const order = { ...d.order }
      delete order[id]
      return {
        ...d,
        hidden: d.hidden.filter((x) => x !== id),
        off,
        order,
        text: Object.fromEntries(Object.entries(d.text).filter(([k]) => !k.startsWith(`${id}/`))),
      }
    })
  const toggle = (id: string) =>
    update((d) => ({
      ...d,
      hidden: d.hidden.includes(id) ? d.hidden.filter((x) => x !== id) : [...d.hidden, id],
    }))
  const remove = (id: string) =>
    update((d) => {
      const own = { ...d.own }
      delete own[id]
      return {
        ...d,
        own,
        cover: d.cover.filter((x) => x !== id),
        later: d.later.filter((x) => x !== id),
      }
    })
  return (
    <section aria-label={heading}>
      <h3 className="ed-h">{heading}</h3>
      <ul>
        {order(g).map((id, i, list) => {
          const own = draft.own[id]
          const atStart = i === 0 && !(own && g === 'later')
          const atEnd = i === list.length - 1 && !(own && g === 'cover')
          const step = (by: number) => {
            const lists = { cover: order('cover'), later: order('later') }
            const next = own
              ? moveAcross(lists, id, by)
              : { ...lists, [g]: moveBy(lists[g], id, by) }
            update((d) => ({ ...d, ...next }))
            sayPlace(id, next)
          }
          const hidden = draft.hidden.includes(id)
          const t = titleOf(id)
          return (
            <SectionRow key={id} id={id} title={t}>
              <label className="ed-title">
                <input type="checkbox" checked={!hidden} onChange={() => toggle(id)} />
                <span className={cn(hidden && 'text-faint line-through')}>{t}</span>
                {own && <span className="text-faint">{KIND[own.kind].toLowerCase()}</span>}
              </label>
              <button
                type="button"
                className="ed-icon"
                aria-label={`Move ${t} up`}
                disabled={atStart}
                onClick={() => step(-1)}
              >
                <ChevronUp className="size-3.5" aria-hidden />
              </button>
              <button
                type="button"
                className="ed-icon"
                aria-label={`Move ${t} down`}
                disabled={atEnd}
                onClick={() => step(1)}
              >
                <ChevronDown className="size-3.5" aria-hidden />
              </button>
              {own ? (
                <button
                  type="button"
                  className="ed-icon"
                  aria-label={`Remove ${t}`}
                  onClick={() => remove(id)}
                >
                  <Trash2 className="size-3.5" aria-hidden />
                </button>
              ) : (
                <Tip tip="Reset this section: show it, keep all items, restore edited text">
                  <button
                    type="button"
                    className="ed-icon"
                    aria-label={`Reset ${t} to data`}
                    onClick={() => reset(id)}
                  >
                    <RotateCcw className="size-3.5" aria-hidden />
                  </button>
                </Tip>
              )}
            </SectionRow>
          )
        })}
      </ul>
    </section>
  )
}

export function Outline({ titleOf }: { titleOf: (id: string) => string }) {
  const { draft, update, say } = useContext(EditorCtx)!
  const { order } = useContext(OrderCtx)
  const sensors = useDragSensors(sortableKeyboardCoordinates)
  const all = [...order('cover'), ...order('later')]
  const groupName = (g: Group) => (g === 'cover' ? 'Cover page' : 'Later pages')
  const sayPlace: Place = (id, lists) => {
    const g: Group = lists.cover.includes(id) ? 'cover' : 'later'
    say(`${titleOf(id)}: ${groupName(g)}, ${lists[g].indexOf(id) + 1} of ${lists[g].length}.`)
  }
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const id = String(active.id)
    if (!over || over.id === active.id) return say(`${titleOf(id)} stays where it was.`)
    const lists = { cover: order('cover'), later: order('later') }
    const next = dropSection(lists, id, String(over.id), id in draft.own)
    if (next === lists)
      return say(
        `${titleOf(id)} stays on its page: only your own blocks move between the cover and the later pages.`,
      )
    update((d) => ({ ...d, ...next }))
    sayPlace(id, next)
  }
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={onDragEnd}
      accessibility={{ announcements: sectionAnnouncements(titleOf), screenReaderInstructions }}
    >
      <SortableContext items={all} strategy={verticalListSortingStrategy}>
        <SectionGroup g="cover" heading="Cover page" titleOf={titleOf} sayPlace={sayPlace} />
        <SectionGroup g="later" heading="Later pages" titleOf={titleOf} sayPlace={sayPlace} />
      </SortableContext>
    </DndContext>
  )
}
