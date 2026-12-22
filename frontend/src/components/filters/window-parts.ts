import { rangeKey, splitWindow, WindowKind } from '@/lib/nav/window'
import type { Field, PanelProps } from './filter-panel'

export function windowParts(p: PanelProps) {
  const served = new Set(p.windows.map((w) => w.value))
  const cur = splitWindow(p.window)
  const all = p.windows.find((w) => w.kind === WindowKind.all)
  const patches = (p.patches ?? []).filter(
    (x) => cur.scope === 'all' || !x.scopes || x.scopes.includes(cur.scope),
  )
  const at = (v?: string) => patches.findIndex((x) => x.value === v)
  const ranges = p.ranges && new Set(p.ranges)
  const serves = (key: string) => {
    const r = splitWindow(key)
    return (
      served.has(key) ||
      (ranges ? ranges.has(key) : !!r.from && at(r.from) >= 0 && at(r.from) <= at(r.to))
    )
  }
  const go = (scope: string, from?: string, to?: string) =>
    p.onWindow(
      from && to ? rangeKey(scope, from, to) : scope === 'all' ? (all?.value ?? 'all') : scope,
    )
  const scopeField = (kind: 'season' | 'event', label: string): Field => ({
    key: `window-${kind}`,
    label,
    any: 'Any',
    choices: p.windows.filter((w) => w.kind === kind),
    values: p.windows.some((w) => w.kind === kind && w.value === cur.scope) ? [cur.scope] : [],
    onChange: (v) => {
      const scope = v[0] ?? 'all'
      const keep = cur.from && cur.to && serves(rangeKey(scope, cur.from, cur.to))
      go(scope, keep ? cur.from : undefined, keep ? cur.to : undefined)
    },
  })
  const firstTo = (from: string) =>
    patches.slice(at(from)).find((x) => serves(rangeKey(cur.scope, from, x.value)))?.value
  const from: Field = {
    key: 'window-from',
    label: 'Patches from',
    any: 'Any',
    choices: patches.map((x) => ({
      ...x,
      note: x.count === undefined ? undefined : `${x.count} ${p.unit}`,
      off: firstTo(x.value) ? undefined : `No served range starts at ${x.label} here`,
    })),
    values: cur.from ? [cur.from] : [],
    onChange: (v) => {
      const start = v[0]
      if (!start) return go(cur.scope)
      const end =
        cur.to && at(cur.to) >= at(start) && serves(rangeKey(cur.scope, start, cur.to))
          ? cur.to
          : firstTo(start)
      go(cur.scope, start, end)
    },
  }
  const to: Field = {
    key: 'window-to',
    label: 'to',
    any: 'Any',
    choices: cur.from
      ? patches.slice(at(cur.from)).map((x) => {
          const key = rangeKey(cur.scope, cur.from!, x.value)
          return { ...x, note: undefined, off: serves(key) ? undefined : 'Not a patch range' }
        })
      : [],
    values: cur.to ? [cur.to] : [],
    onChange: (v) => (v[0] ? go(cur.scope, cur.from, v[0]) : go(cur.scope)),
  }
  return {
    served,
    serves,
    cur,
    all,
    go,
    season: scopeField('season', 'Season'),
    event: scopeField('event', 'Event'),
    from,
    to,
    patches,
  }
}

export type WindowParts = ReturnType<typeof windowParts>

const patchText = (from?: string, to?: string) =>
  from && to ? (from === to ? from : `${from}–${to}`) : 'Any'

export function windowChipSpecs(p: PanelProps) {
  const w = windowParts(p)
  const fallback = p.defaultWindow ?? w.all?.value ?? 'all'
  const base = splitWindow(fallback)
  const scopeChip = (f: Field) => {
    const now = f.choices.find((c) => c.value === f.values[0])
    const start = f.choices.some((c) => c.value === base.scope) ? base.scope : undefined
    return {
      key: f.key,
      label: f.label,
      text: now?.label ?? 'Any',
      changed: now?.value !== start,
      reset: () => f.onChange(start ? [start] : []),
      shown: f.choices.length > 0,
      field: f,
    }
  }
  const resetPatch = () =>
    base.from && base.to && w.serves(rangeKey(w.cur.scope, base.from, base.to))
      ? w.go(w.cur.scope, base.from, base.to)
      : base.from
        ? p.onWindow(fallback)
        : w.from.onChange([])
  const chips = [
    scopeChip(w.season),
    scopeChip(w.event),
    {
      key: 'window-patch',
      label: 'Patch',
      text: patchText(w.cur.from, w.cur.to),
      changed: patchText(w.cur.from, w.cur.to) !== patchText(base.from, base.to),
      reset: resetPatch,
      shown: w.patches.length > 0,
      field: undefined,
    },
  ]
  return { w, chips: chips.filter((c) => c.shown) }
}

export const windowChanges = (p: PanelProps) =>
  windowChipSpecs(p).chips.filter((c) => c.changed).length
