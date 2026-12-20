import { rangeKey, splitWindow } from '@/lib/nav/window'
import type { Choice, Field, PanelProps } from './filter-panel'

export const lastN = (v: string) => Number(v.slice(5))
const isLast = (v?: string) => !!v?.startsWith('last-')
const partsOf = (v: string) => (isLast(v) ? { scope: 'all' } : splitWindow(v))

export function lastChoices(p: PanelProps): Choice[] {
  const one = p.unit.replace(/s$/, '')
  return p.windows
    .filter((w) => w.kind === 'last')
    .map((w) => {
      const dropped = lastN(w.value) - (w.count ?? lastN(w.value))
      return {
        ...w,
        count: dropped > 0 ? undefined : w.count,
        label: dropped > 0 ? `Last ${lastN(w.value)}, ${w.count} kept` : `Last ${lastN(w.value)}`,
        note: dropped > 0 ? undefined : `${w.count} ${p.unit}`,
        hint:
          dropped > 0
            ? `${dropped} ${dropped === 1 ? `${one} was the only one` : `${p.unit} were the only ones`} of their event and ${dropped === 1 ? 'is' : 'are'} never shown alone`
            : undefined,
      }
    })
    .sort((a, b) => lastN(a.value) - lastN(b.value))
}

export function windowParts(p: PanelProps) {
  const served = new Map(
    p.windows.flatMap((w) => [
      [w.value, w] as const,
      ...(w.also ?? []).map((a) => [a, w] as const),
    ]),
  )
  const cur = partsOf(p.window)
  const all = p.windows.find((w) => w.kind === 'all')
  const patches = (p.patches ?? []).filter(
    (x) => cur.scope === 'all' || !x.scopes || x.scopes.includes(cur.scope),
  )
  const at = (v?: string) => patches.findIndex((x) => x.value === v)
  // any range between two listed patches is asked for; the answer says if it has no games
  const serves = (key: string) => {
    const r = splitWindow(key)
    return served.has(key) || (!!r.from && at(r.from) >= 0 && at(r.from) <= at(r.to))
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
    last: lastChoices(p),
    patches,
  }
}

export type WindowParts = ReturnType<typeof windowParts>

const patchText = (from?: string, to?: string) =>
  from && to ? (from === to ? from : `${from}–${to}`) : 'Any'

export function windowFields(p: PanelProps): Field[] {
  const w = windowParts(p)
  const recent: Field = {
    key: 'window-recent',
    label: 'Recent',
    any: 'Any',
    choices: w.last,
    values: isLast(p.window) ? [p.window] : [],
    onChange: (v) => p.onWindow(v[0] ?? p.defaultWindow ?? w.all?.value ?? 'all'),
  }
  return [w.event, recent].filter((f) => f.choices.length > 0)
}

export function windowChipSpecs(p: PanelProps) {
  const w = windowParts(p)
  const fallback = p.defaultWindow ?? w.all?.value ?? 'all'
  const base = partsOf(fallback)
  const lastNow = isLast(p.window)
  const scopeOf = (f: Field) => f.choices.find((c) => c.value === f.values[0])
  const season = scopeOf(w.season)
  const baseSeason = w.season.choices.some((c) => c.value === base.scope) ? base.scope : undefined
  const resetScope = (f: Field, to?: string) => () => f.onChange(to ? [to] : [])
  const resetPatch = () =>
    base.from && base.to && w.serves(rangeKey(w.cur.scope, base.from, base.to))
      ? w.go(w.cur.scope, base.from, base.to)
      : base.from
        ? p.onWindow(fallback)
        : w.from.onChange([])
  const chips = [
    {
      key: 'season',
      label: 'Season',
      text: season?.value ?? 'Any',
      changed: season?.value !== baseSeason,
      reset: resetScope(w.season, baseSeason),
      shown: w.season.choices.length > 0,
    },
    {
      key: 'patch',
      label: 'Patch',
      text: patchText(w.cur.from, w.cur.to),
      changed: !lastNow && patchText(w.cur.from, w.cur.to) !== patchText(base.from, base.to),
      reset: resetPatch,
      shown: w.patches.length > 0,
      wide: true,
    },
  ]
  return { w, chips: chips.filter((c) => c.shown) }
}

export const windowChanges = (p: PanelProps) =>
  windowChipSpecs(p).chips.filter((c) => c.changed).length

export function windowCount(p: PanelProps) {
  const used = p.answer?.value ?? p.window
  const name =
    p.windows.find((w) => w.value === used || w.also?.includes(used))?.label ??
    p.labelOf?.(used) ??
    used
  const winCount =
    p.answer?.games ??
    p.windows.find((w) => w.value === p.window || w.also?.includes(p.window))?.count
  if (winCount === undefined) return { winCount, winText: name }
  const cut = p.total !== undefined && p.total !== winCount
  return { winCount, winText: `${name}, ${cut ? `${p.total} of ${winCount}` : winCount} ${p.unit}` }
}
