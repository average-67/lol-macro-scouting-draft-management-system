import { useNavigate } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import type { FiltersOut, TeamEntry } from '@/api/generated'
import type { Answer } from '@/hooks/page-scope'
import { useFilters } from '@/api/generated'
import { usePageSearch, useRouteTeam, useTeamList } from '@/hooks/use-teams'
import type { PageSearch } from '@/lib/nav/page-search'
import { windowKey, windowLabel } from '@/lib/nav/window'
import { ok } from '@/lib/query/api'
import { cn } from '@/lib/utils'
import { type Field, FilterPanel, type PanelProps, type WindowChoice } from './filter-panel'

export type FilterKey = 'window' | 'vs' | 'side' | 'game'

type FilterProps = {
  keys: FilterKey[]
  answer?: Answer | null
  defaultWindow?: string
  quick?: boolean
}

type Patch = { [K in keyof PageSearch]?: PageSearch[K] }

type Ctx = {
  search: PageSearch
  team: string
  teams: TeamEntry[]
  f?: FiltersOut
  where: string
  both: boolean
  set: (patch: Patch) => void
}

const BOTH = 'Pick a side or a game in the series, not both'

const vsField = (c: Ctx): Field => {
  const met = new Map((c.f?.opponents ?? []).map((o) => [o.value, o.games]))
  return {
    key: 'vs',
    label: 'Opponent',
    any: 'Any team',
    values: c.search.vs ? [c.search.vs] : [],
    choices: c.teams
      .filter((t) => t.slug !== c.team)
      .map((t) => ({
        value: t.slug,
        label: t.name,
        note: (met.get(t.slug) ?? 0) >= 2 ? `${met.get(t.slug)} meetings` : undefined,
        off:
          c.f?.opponents && !met.has(t.slug)
            ? `No games against ${t.name} in ${c.where}`
            : undefined,
      })),
    onChange: (v) => c.set({ vs: v[0] }),
  }
}

const sideField = (c: Ctx): Field => ({
  key: 'side',
  label: 'Side',
  any: 'Both',
  segmented: true,
  values: c.search.side ? [c.search.side] : [],
  choices: (['blue', 'red'] as const).map((v) => ({
    value: v,
    label: v === 'blue' ? 'Blue' : 'Red',
    off: c.search.game !== undefined && c.both ? BOTH : undefined,
  })),
  onChange: (v) => c.set({ side: v[0] as PageSearch['side'] }),
})

const gameField = (c: Ctx): Field => ({
  key: 'game',
  label: 'Game in series',
  any: 'Any',
  segmented: true,
  values: c.search.game === undefined ? [] : [String(c.search.game)],
  choices: [1, 2, 3, 4, 5].map((n) => ({
    value: String(n),
    label: String(n),
    off: c.search.side && c.both ? BOTH : undefined,
  })),
  onChange: (v) => c.set({ game: v[0] === undefined ? undefined : Number(v[0]) }),
})

const BUILD: Record<Exclude<FilterKey, 'window'>, (c: Ctx) => Field> = {
  vs: vsField,
  side: sideField,
  game: gameField,
}

const windowsOf = (f?: FiltersOut): WindowChoice[] => [
  { value: 'all', label: windowLabel('all'), kind: 'all' },
  ...(f?.seasons ?? []).map((w) => ({
    value: w.value,
    label: windowLabel(w.value),
    count: w.games,
    kind: 'season' as const,
  })),
  ...(f?.events ?? []).map((w) => ({
    value: w.value,
    label: windowLabel(w.value),
    count: w.games,
    kind: 'event' as const,
  })),
]

const patchesOf = (f?: FiltersOut) =>
  (f?.patches ?? []).map((x) => ({ value: x.value, label: x.value, count: x.games }))

// the answer's own window, when the API fell back from the team's meta window with none asked for
// (a head to head or report the team's latest patches do not cover): it is then the default
const fellBack = (asked?: string, answer?: Answer | null, meta?: string) =>
  !asked && answer && windowKey(answer.window) !== meta ? windowKey(answer.window) : undefined

function usePanel({ keys, answer, defaultWindow: pageDefault, quick }: FilterProps): PanelProps {
  const team = useRouteTeam() ?? ''
  const search = usePageSearch()
  const navigate = useNavigate()
  const { list: teams } = useTeamList()
  const base = ok(useFilters(team, undefined, { query: { enabled: !!team } }).data)
  const asked = search.window ?? pageDefault
  const fell = fellBack(asked, answer, base?.window.key)
  const q = useFilters(team, { window: asked ?? fell }, { query: { enabled: !!team } })
  const f = ok(q.data)
  const defaultWindow = pageDefault ?? fell ?? base?.window.key ?? 'all'
  const current = search.window ?? defaultWindow
  const set = (patch: Patch) => navigate({ to: '.', search: { ...search, ...patch } })
  const c: Ctx = {
    search,
    team,
    teams,
    f,
    where: windowLabel(f?.window ?? current),
    both: keys.includes('side') && keys.includes('game'),
    set,
  }
  const fields = keys.flatMap((k) => (k === 'window' ? [] : [BUILD[k](c)]))
  const winCount = f?.window.key === current ? f.games : undefined
  const shown = answer ?? f
  return {
    windows: windowsOf(f),
    patches: patchesOf(f),
    ranges: f?.ranges,
    labelOf: (v) => windowLabel(v),
    quick,
    window: keys.includes('window') ? current : '',
    answer: shown ? { value: windowKey(shown.window), games: shown.games } : undefined,
    defaultWindow,
    onWindow: (w) => set({ window: w === defaultWindow ? undefined : w }),
    fields,
    total: fields.every((x) => x.values.length === 0) ? winCount : undefined,
    unit: 'games',
    loading: q.isLoading,
    onClear: () => set(Object.fromEntries(['window', ...keys].map((k) => [k, undefined]))),
  }
}

export function PageFilters(props: FilterProps) {
  return <FilterPanel {...usePanel(props)} />
}

export function FilterBy({
  param,
  value,
  name,
  children,
  className,
}: {
  param: 'side' | 'game'
  value: 'blue' | 'red' | number
  name: string
  children: ReactNode
  className?: string
}) {
  const search = usePageSearch()
  const navigate = useNavigate()
  const on = search[param] === value
  const other = param === 'side' ? 'game' : 'side'
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={`Filter by ${name}`}
      title={on ? `Showing ${name} only: click to show all` : `Show ${name} only`}
      onClick={() =>
        navigate({
          to: '.',
          search: { ...search, [param]: on ? undefined : value, [other]: undefined },
        })
      }
      className={cn(
        'cursor-pointer rounded-sm text-left underline decoration-dotted decoration-1 underline-offset-4 hover:text-foreground hover:decoration-solid focus-visible:outline-2 focus-visible:outline-ring',
        on && 'font-medium text-foreground decoration-solid',
        className,
      )}
    >
      {children}
    </button>
  )
}
