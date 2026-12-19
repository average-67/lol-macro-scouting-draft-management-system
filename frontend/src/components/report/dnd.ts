import {
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
  KeyboardSensor,
  type KeyboardCoordinateGetter,
  MouseSensor,
  TouchSensor,
  pointerWithin,
  rectIntersection,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import { getEventCoordinates } from '@dnd-kit/utilities'
import { createContext, type ReactNode, useContext } from 'react'
import type { BoardRow, Draft, Group, OwnBlock, Place } from '@/lib/report/report-store'
import {
  addToken,
  moveToken,
  ordered,
  placePin,
  removeToken,
  reorderIn,
} from '@/lib/report/report-store'

export type SectionDef = { id: string; title: string; group: Group; render: () => ReactNode }
export type Entity = { name: string; icon: ReactNode }
export type MapChoice = { id: string; label: string; node: ReactNode }
export type BoardDef = {
  title: string
  rows: BoardRow[]
  entity: Entity[]
  map?: Entity[]
  noun: string
}

export type Api = {
  editing: boolean
  draft: Draft
  update: (fn: (d: Draft) => Draft) => void
  say: (s: string) => void
  saved: boolean
  keep: (ok: boolean) => void
  setText: (id: string, value?: string, orig?: string) => void
  toggleItem: (section: string, key: string) => void
  pool: Entity[]
  maps?: MapChoice[]
  board?: BoardDef
  picked: string
  pick: (name: string) => void
}

export const EditorCtx = createContext<Api | null>(null)
export const SectionCtx = createContext('cover')
export const OrderCtx = createContext<{
  order: (g: Group) => string[]
  defs: Record<string, SectionDef>
}>({ order: () => [], defs: {} })
export const ListCtx = createContext<{ id: string; keys: string[] } | null>(null)

export function useKept() {
  const ed = useContext(EditorCtx)
  const sec = useContext(SectionCtx)
  return { editing: !!ed?.editing, off: (k: string) => !!ed?.draft.off[sec]?.includes(k) }
}

export type Kind = BoardRow['kind']
export type Spot =
  | {
      type: 'token'
      block: string
      row: string
      label: string
      index: number
      name: string
      kind: Kind
    }
  | {
      type: 'copy'
      label: string
      name?: string
      kind?: Kind
      badge?: string
      list?: string
      keys?: string[]
      section?: string
      key?: string
    }
  | { type: 'pin'; block: string; index: number; name: string; label: string }
  | { type: 'row'; block: string; row: string; label: string; kind: Kind }
  | { type: 'mini'; block: string; label: string }

export const DIRS: Record<string, [number, number]> = {
  ArrowRight: [1, 0],
  ArrowLeft: [-1, 0],
  ArrowDown: [0, 1],
  ArrowUp: [0, -1],
}

export const spot = (x: { data: { current?: unknown } } | null | undefined) =>
  x?.data.current as Spot | undefined

function fits(a: Spot, o: Spot) {
  if (o.type === 'row' || o.type === 'token')
    return a.type === 'token'
      ? a.block === o.block && a.kind === o.kind
      : a.type === 'copy' && !!a.name && a.kind === o.kind
  if (o.type === 'copy') return a.type === 'copy' && !!a.list && a.list === o.list
  if (o.type === 'mini')
    return (
      (a.type === 'copy' && !!a.name && a.kind === 'entity') ||
      (a.type === 'pin' && a.block === o.block)
    )
  return false
}

export const collide: CollisionDetection = (args) => {
  const a = spot(args.active)!
  const droppableContainers = args.droppableContainers.filter((c) => fits(a, spot(c)!))
  if (!args.pointerCoordinates) return rectIntersection({ ...args, droppableContainers })
  return pointerWithin({ ...args, droppableContainers }).sort(
    (x, y) => Number(String(x.id).startsWith('row:')) - Number(String(y.id).startsWith('row:')),
  )
}

export const keyboardSlots: KeyboardCoordinateGetter = (
  event,
  { context: { active, collisionRect, droppableRects, droppableContainers, over } },
) => {
  const d = DIRS[event.code]
  if (!d || !active || !collisionRect) return undefined
  event.preventDefault()
  const a = spot(active)!
  const cx = collisionRect.left + collisionRect.width / 2
  const cy = collisionRect.top + collisionRect.height / 2
  let best: { left: number; top: number; width: number; height: number } | undefined
  let score = Infinity
  for (const c of droppableContainers.getEnabled()) {
    const r = droppableRects.get(c.id)
    if (!r || c.id === over?.id || !fits(a, spot(c)!)) continue
    const ahead =
      d[0] > 0
        ? r.left > cx
        : d[0] < 0
          ? r.left + r.width < cx
          : d[1] > 0
            ? r.top > cy
            : r.top + r.height < cy
    if (!ahead) continue
    const dx = r.left + r.width / 2 - cx
    const dy = r.top + r.height / 2 - cy
    const along = dx * d[0] + dy * d[1]
    const s = along + 2 * Math.abs(d[0] ? dy : dx)
    if (s < score) [score, best] = [s, r]
  }
  return (
    best && {
      x: best.left + (best.width - collisionRect.width) / 2,
      y: best.top + (best.height - collisionRect.height) / 2,
    }
  )
}

const named = (s?: Spot) => (s && 'name' in s && s.name) || s?.label
const where = (o: Spot) =>
  o.type === 'token'
    ? `${o.label}, place ${o.index + 1}`
    : o.type === 'copy'
      ? `the place of ${o.label}`
      : o.label
export const announcements: Announcements = {
  onDragStart: ({ active }) => `Picked up ${named(spot(active))}.`,
  onDragOver: ({ active, over }) =>
    over
      ? `${named(spot(active))} is over ${where(spot(over)!)}.`
      : `${named(spot(active))} is off the board: dropped here, it leaves its row.`,
  onDragEnd: () => undefined,
  onDragCancel: ({ active }) => `${named(spot(active))} put back where it was.`,
}
export const screenReaderInstructions = {
  draggable:
    'Press Space to pick it up, the arrow keys to move it between slots, Space to drop it, Escape to cancel.',
}

export function useDragSensors(keys: KeyboardCoordinateGetter) {
  return useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: keys }),
  )
}

const CANNOT = 'Cannot move there: the row is full, holds it already or takes another kind.'

export function tokenMove(rows: BoardRow[], from: Place, to: Place): [BoardRow[], string] {
  const next = moveToken(rows, from, to)
  if (next === rows) return [rows, CANNOT]
  const name = rows.find((r) => r.id === from.row)!.items[from.index]
  const target = next.find((r) => r.id === to.row)!
  return [
    next,
    `${name}: ${target.label}, ${target.items.indexOf(name) + 1} of ${target.items.length}.`,
  ]
}

export const focusToken = (block: string, row: string, name: string) =>
  requestAnimationFrame(() =>
    document
      .querySelector<HTMLElement>(`[data-token="${CSS.escape(`${block}:${row}:${name}`)}"]`)
      ?.focus(),
  )

export const sectionAnnouncements = (titleOf: (id: string) => string): Announcements => ({
  onDragStart: ({ active }) => `Picked up ${titleOf(String(active.id))}.`,
  onDragOver: ({ active, over }) =>
    over ? `${titleOf(String(active.id))} is over ${titleOf(String(over.id))}.` : undefined,
  onDragEnd: () => undefined,
  onDragCancel: ({ active }) => `${titleOf(String(active.id))} put back where it was.`,
})

type Editor = Pick<Api, 'update' | 'say'> & { draft: () => Draft }
type Of<T extends Spot['type']> = Extract<Spot, { type: T }>

const patchOwn = (ed: Editor, id: string, p: Partial<OwnBlock>) =>
  ed.update((d) => ({ ...d, own: { ...d.own, [id]: { ...d.own[id], ...p } } }))
const rowsOf = (ed: Editor, id: string) => ed.draft().own[id]?.rows ?? []

function dropToken(ed: Editor, a: Of<'token'>, o: Spot | undefined, e: DragEndEvent) {
  const rows = rowsOf(ed, a.block)
  if (!o) {
    const start = getEventCoordinates(e.activatorEvent)
    const under = start ? document.elementsFromPoint(start.x + e.delta.x, start.y + e.delta.y) : []
    if (!start || under.some((el) => el.closest(`[data-board="${CSS.escape(a.block)}"]`)))
      return ed.say(CANNOT)
    patchOwn(ed, a.block, { rows: removeToken(rows, a.row, a.index) })
    return ed.say(`${a.name} removed from ${a.label}.`)
  }
  if (o.type !== 'row' && o.type !== 'token') return
  if (o.type === 'token' && o.row === a.row && o.index === a.index)
    return ed.say(`${a.name} stays in ${a.label}, place ${a.index + 1}.`)
  const to = {
    row: o.row,
    index: o.type === 'token' ? o.index : rows.find((r) => r.id === o.row)!.items.length,
  }
  const [next, msg] = tokenMove(rows, { row: a.row, index: a.index }, to)
  ed.say(msg)
  if (next === rows) return
  patchOwn(ed, a.block, { rows: next })
  if (e.activatorEvent instanceof KeyboardEvent) focusToken(a.block, to.row, a.name)
}

function dropOnMap(ed: Editor, a: Of<'pin'> | Of<'copy'>, o: Of<'mini'>, e: DragEndEvent) {
  const name = a.name!
  const start = getEventCoordinates(e.activatorEvent)
  const r = e.active.rect.current.translated
  const at = start
    ? { x: start.x + e.delta.x, y: start.y + e.delta.y }
    : r && { x: r.left + r.width / 2, y: r.top + r.height / 2 }
  const m = e.over!.rect
  const x = at ? (at.x - m.left) / m.width : 0.5
  const y = at ? (at.y - m.top) / m.height : 0.5
  const pins = ed.draft().own[o.block]?.pins ?? []
  patchOwn(ed, o.block, {
    pins: placePin(pins, name, x, y, a.type === 'pin' ? a.index : undefined),
  })
  ed.say(`${name} placed on the map.`)
}

function dropCopy(ed: Editor, a: Of<'copy'>, o: Spot) {
  if (
    o.type === 'copy' &&
    a.list &&
    a.keys &&
    a.section !== undefined &&
    a.key !== undefined &&
    o.key !== undefined
  ) {
    if (o.key === a.key) return ed.say(`${a.label} stays in place.`)
    const section = a.section
    const stored = reorderIn(ed.draft().order?.[section], a.keys, a.key, o.key)
    ed.update((d) => ({ ...d, order: { ...d.order, [section]: stored } }))
    const now = ordered(a.keys, stored)
    return ed.say(`${a.label}: place ${now.indexOf(a.key) + 1} of ${now.length}.`)
  }
  if ((o.type !== 'row' && o.type !== 'token') || !a.name) return
  const rows = rowsOf(ed, o.block)
  const next = addToken(rows, o.row, a.name, o.type === 'token' ? o.index : undefined, a.badge)
  if (next === rows) return ed.say(CANNOT)
  patchOwn(ed, o.block, { rows: next })
  const target = next.find((r) => r.id === o.row)!
  ed.say(
    `${a.name}: ${target.label}, ${target.items.indexOf(a.name) + 1} of ${target.items.length}.`,
  )
}

export function drop(ed: Editor, e: DragEndEvent) {
  const a = spot(e.active)!
  const o = spot(e.over)
  if (a.type === 'token') return dropToken(ed, a, o, e)
  if (a.type === 'pin' && !o) {
    const pins = ed.draft().own[a.block]?.pins ?? []
    patchOwn(ed, a.block, { pins: pins.filter((_, i) => i !== a.index) })
    return ed.say(`${a.name} removed from the map.`)
  }
  if (!o) return ed.say(`${a.label} put back where it was.`)
  if (o.type === 'mini' && (a.type === 'pin' || a.type === 'copy') && a.name)
    return dropOnMap(ed, a, o, e)
  if (a.type === 'copy') dropCopy(ed, a, o)
}
