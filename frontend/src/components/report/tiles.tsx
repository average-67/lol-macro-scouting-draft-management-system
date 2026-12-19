import { useDraggable } from '@dnd-kit/core'
import { SortableContext, rectSortingStrategy, useSortable } from '@dnd-kit/sortable'
import { CSS as Css } from '@dnd-kit/utilities'
import { GripVertical } from 'lucide-react'
import {
  Children,
  type ReactElement,
  type ReactNode,
  isValidElement,
  useContext,
  useEffect,
  useId,
  useRef,
} from 'react'
import { ordered, reorderIn } from '@/lib/report/report-store'
import { live, unitLabel } from '@/lib/stats/rate'
import { Tip } from '@/components/shared/hint'
import { cn } from '@/lib/utils'
import { EditorCtx, ListCtx, SectionCtx, type Api, type Kind, type Spot, useKept } from './dnd'

export function PickBox({ k }: { k: string }) {
  const ed = useContext(EditorCtx)
  const sec = useContext(SectionCtx)
  if (!ed?.editing) return null
  return (
    <label className="ed-pick no-print">
      <input
        type="checkbox"
        checked={!ed.draft.off[sec]?.includes(k)}
        onChange={() => ed.toggleItem(sec, k)}
        aria-label="Keep this item in the report"
      />
    </label>
  )
}

export function Kept({
  k,
  as: Tag = 'li',
  box = true,
  corner,
  className,
  children,
}: {
  k: string
  as?: 'li' | 'tr' | 'div'
  box?: boolean
  corner?: boolean
  className?: string
  children: ReactNode
}) {
  const { editing, off } = useKept()
  const isOff = off(k)
  if (isOff && !editing) return null
  if (!editing) return <Tag className={className}>{children}</Tag>
  return (
    <Tag className={cn(className, 'ed-item', corner && 'ed-corner', isOff && 'ed-off')}>
      {box && <PickBox k={k} />}
      {children}
    </Tag>
  )
}

const rateBadge = (r?: { x: number; n: number; unit?: string }) =>
  r && live(r) ? `${r.x}/${r.n}${r.unit ? ` ${unitLabel(r.unit)}` : ''}` : undefined

export function KeptTile({
  k,
  label,
  drag,
  rate,
  className,
  children,
}: {
  k: string
  label: string
  drag?: { name: string; kind?: Kind }
  rate?: { x: number; n: number; unit?: string }
  className?: string
  children: ReactNode
}) {
  const { editing, off } = useKept()
  const ed = useContext(EditorCtx)
  const list = useContext(ListCtx)
  const section = useContext(SectionCtx)
  const s = useSortable({
    id: `tile:${list?.id}:${k}`,
    data: {
      type: 'copy',
      label,
      name: drag?.name,
      kind: drag && (drag.kind ?? 'entity'),
      badge: rateBadge(rate),
      list: list?.id,
      keys: list?.keys,
      section,
      key: k,
    } satisfies Spot,
    disabled: !editing || !list,
  })
  const press = useRef(false)
  useEffect(() => {
    if (s.isDragging) press.current = false
  }, [s.isDragging])
  const moveEarlier = () => ed && list && earlier(ed, section, list.keys, k, label)
  const isOff = off(k)
  if (isOff && !editing) return null
  if (!editing) return <li className={className}>{children}</li>
  return (
    <li
      ref={s.setNodeRef}
      style={{ transform: Css.Translate.toString(s.transform), transition: s.transition }}
      className={cn(
        className,
        'ed-item ed-corner',
        isOff && 'ed-off',
        s.isDragging && 'ed-dragging',
      )}
    >
      <Tip tip="Drag to move or copy it; a click moves it one place earlier">
        <button
          type="button"
          ref={s.setActivatorNodeRef}
          className="ed-grab no-print"
          aria-label={`Drag ${label}`}
          data-name={drag?.name}
          data-kind={drag && (drag.kind ?? 'entity')}
          {...s.attributes}
          {...s.listeners}
          onPointerDown={(e) => (press.current = e.button === 0)}
          onPointerLeave={() => (press.current = false)}
          onPointerUp={() => {
            if (press.current) moveEarlier()
            press.current = false
          }}
          onClick={(e) => e.detail === 0 && moveEarlier()}
        >
          <GripVertical className="size-3.5" aria-hidden />
        </button>
      </Tip>
      <PickBox k={k} />
      {children}
    </li>
  )
}

function earlier(ed: Api, section: string, keys: string[], k: string, label: string) {
  const now = ordered(keys, ed.draft.order?.[section])
  const i = now.indexOf(k)
  if (now.length < 2) return
  const target = now[i === 0 ? now.length - 1 : i - 1]
  const stored = reorderIn(ed.draft.order?.[section], keys, k, target)
  ed.update((d) => ({ ...d, order: { ...d.order, [section]: stored } }))
  const next = ordered(keys, stored)
  ed.say(`${label}: place ${next.indexOf(k) + 1} of ${next.length}.`)
}

export function TileList({ children }: { children: ReactNode }) {
  const ed = useContext(EditorCtx)
  const section = useContext(SectionCtx)
  const id = useId()
  const items = Children.toArray(children).filter(isValidElement) as ReactElement<{ k?: string }>[]
  const keys = items.map((c) => c.props.k)
  if (keys.some((k) => k === undefined) || new Set(keys).size !== keys.length) return children
  const sorted = ordered(keys as string[], ed?.draft.order?.[section])
  const byKey = new Map(items.map((c) => [c.props.k, c]))
  return (
    <ListCtx.Provider value={{ id, keys: keys as string[] }}>
      <SortableContext items={sorted.map((k) => `tile:${id}:${k}`)} strategy={rectSortingStrategy}>
        {sorted.map((k) => byKey.get(k))}
      </SortableContext>
    </ListCtx.Provider>
  )
}

export function DragChip({
  name,
  kind = 'entity',
  children,
}: {
  name: string
  kind?: Kind
  children: ReactNode
}) {
  const ed = useContext(EditorCtx)
  const d = useDraggable({
    id: `chip:${useId()}`,
    data: { type: 'copy', label: name, name, kind } satisfies Spot,
    disabled: !ed?.editing,
  })
  if (!ed?.editing) return children
  return (
    <button
      type="button"
      ref={d.setNodeRef}
      className="ed-chip"
      aria-label={`Drag ${name}`}
      data-name={name}
      data-kind={kind}
      {...d.attributes}
      {...d.listeners}
    >
      {children}
    </button>
  )
}
