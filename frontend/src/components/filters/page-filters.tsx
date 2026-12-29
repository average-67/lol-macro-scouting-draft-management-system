import { useNavigate } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import type { FiltersOut } from '@/api/generated'
import type { Answer } from '@/hooks/page-scope'
import { useFilterValues } from '@/api/generated'
import { FILL } from '@/components/draft/sides'
import { usePageSearch, useRouteTeam } from '@/hooks/use-teams'
import type { PageSearch } from '@/lib/nav/page-search'
import { windowKey, WindowKind, windowLabel } from '@/lib/nav/window'
import { ok } from '@/lib/query/api'
import { cn } from '@/lib/utils'
import { type Field, FilterPanel, type PanelProps, type WindowChoice } from './filter-panel'

export type FilterKey = 'window' | 'side' | 'game'

type FilterProps = {
  keys: FilterKey[]
  answer?: Answer | null
  actions?: ReactNode
}

type Patch = { [K in keyof PageSearch]?: PageSearch[K] }

type Ctx = { search: PageSearch; set: (patch: Patch) => void }

const sideField = (c: Ctx): Field => ({
  key: 'side',
  label: 'Side',
  any: 'Both sides',
  segmented: true,
  values: c.search.side ? [c.search.side] : [],
  choices: (['blue', 'red'] as const).map((side) => ({
    value: side,
    label: side === 'blue' ? 'Blue' : 'Red',
    icon: <span className={cn('size-2 shrink-0 rounded-full', FILL[side])} />,
  })),
  // the data is counted by side or by game in the series, so one choice takes the place of the other
  onChange: (v) => c.set({ side: v[0] as PageSearch['side'], game: undefined }),
})

const gameField = (c: Ctx): Field => ({
  key: 'game',
  label: 'Game in series',
  any: 'Any',
  segmented: true,
  group: 'games',
  values: c.search.game === undefined ? [] : [String(c.search.game)],
  choices: [1, 2, 3, 4, 5].map((n) => ({
    value: String(n),
    label: `Game ${n}`,
    hint: c.search.side ? 'Shows both sides again' : undefined,
  })),
  onChange: (v) => c.set({ game: v[0] === undefined ? undefined : Number(v[0]), side: undefined }),
})

const BUILD: Record<Exclude<FilterKey, 'window'>, (c: Ctx) => Field> = {
  side: sideField,
  game: gameField,
}

const windowsOf = (f?: FiltersOut): WindowChoice[] => [
  { value: 'all', label: windowLabel('all'), kind: WindowKind.all },
  ...(f?.seasons ?? []).map((w) => ({
    value: w.value,
    label: windowLabel(w.value),
    count: w.games,
    kind: WindowKind.season,
  })),
  ...(f?.events ?? []).map((w) => ({
    value: w.value,
    label: windowLabel(w.value),
    count: w.games,
    kind: WindowKind.event,
  })),
]

const patchesOf = (f?: FiltersOut) =>
  (f?.patches ?? []).map((x) => ({ value: x.value, label: x.value, count: x.games }))

function usePanel({ keys, answer }: FilterProps): PanelProps {
  const team = useRouteTeam() ?? ''
  const search = usePageSearch()
  const navigate = useNavigate()
  const current = search.window ?? WindowKind.all
  const q = useFilterValues(team, { window: current }, { query: { enabled: !!team } })
  const f = ok(q.data)
  const base = ok(useFilterValues(team, undefined, { query: { enabled: !!team } }).data)
  const set = (patch: Patch) => navigate({ to: '.', search: { ...search, ...patch } })
  const c: Ctx = { search, set }
  const fields = keys.flatMap((k) => (k === 'window' ? [] : [BUILD[k](c)]))
  const shown = answer ?? f
  return {
    windows: windowsOf(base),
    patches: patchesOf(base),
    ranges: base?.ranges,
    window: keys.includes('window') ? current : '',
    answer: shown ? { value: windowKey(shown.window), games: shown.games } : undefined,
    onWindow: (w) => set({ window: w === WindowKind.all ? undefined : w }),
    fields,
    unit: 'games',
    loading: q.isLoading,
    onClear: (group) =>
      set(
        group === 'games'
          ? { window: undefined, game: undefined }
          : { window: undefined, side: undefined, game: undefined },
      ),
  }
}

export function PageFilters(props: FilterProps) {
  return <FilterPanel {...usePanel(props)} actions={props.actions} />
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
      data-tip={on ? `Showing ${name} only: press to show all` : `Show ${name} only`}
      onClick={() =>
        navigate({
          to: '.',
          search: { ...search, [param]: on ? undefined : value, [other]: undefined },
        })
      }
      className={cn(
        'rounded-sm border px-1.5 text-left hover:border-brand hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring max-md:relative max-md:after:absolute max-md:after:-inset-x-2 max-md:after:-inset-y-3',
        on ? 'border-brand bg-accent-tint font-medium text-foreground' : 'border-input',
        className,
      )}
    >
      {children}
    </button>
  )
}
