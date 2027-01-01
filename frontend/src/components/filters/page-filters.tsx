import { useNavigate } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import type { Answer } from '@/hooks/address/page-scope'
import { useFilterValues } from '@/api/generated'
import { FILL } from '@/components/draft/room/sides'
import { usePageSearch, useRouteTeam } from '@/hooks/data/use-teams'
import type { PageSearch } from '@/lib/nav/page-search'
import { windowKey, ALL_GAMES } from '@/lib/nav/window'
import { ok } from '@/lib/query/api'
import { cn } from '@/lib/utils'
import { type Field, FilterPanel, type PanelProps } from './filter-panel'
import { windowChoices } from './window-choices'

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
  values: c.search.side ? [c.search.side] : [],
  choices: (['blue', 'red'] as const).map((side) => ({
    value: side,
    label: side === 'blue' ? 'Blue' : 'Red',
    icon: <span className={cn('size-2 shrink-0 rounded-full', FILL[side])} />,
  })),
  onChange: (v) => c.set({ side: v[0] as PageSearch['side'] }),
})

const gameField = (c: Ctx): Field => ({
  key: 'game',
  label: 'Game in series',
  segmented: true,
  group: 'games',
  values: c.search.game === undefined ? [] : [String(c.search.game)],
  choices: [1, 2, 3, 4, 5].map((n) => ({
    value: String(n),
    label: `Game ${n}`,
  })),
  onChange: (v) => c.set({ game: v[0] === undefined ? undefined : Number(v[0]) }),
})

const BUILD: Record<Exclude<FilterKey, 'window'>, (c: Ctx) => Field> = {
  side: sideField,
  game: gameField,
}

function usePanel({ keys, answer }: FilterProps): PanelProps {
  const team = useRouteTeam() ?? ''
  const search = usePageSearch()
  const navigate = useNavigate()
  const current = search.window ?? ALL_GAMES
  const q = useFilterValues(team, { window: current }, { query: { enabled: !!team } })
  const f = ok(q.data)
  const base = ok(useFilterValues(team, undefined, { query: { enabled: !!team } }).data)
  const set = (patch: Patch) => navigate({ to: '.', search: { ...search, ...patch } })
  const c: Ctx = { search, set }
  const fields = keys.flatMap((k) => (k === 'window' ? [] : [BUILD[k](c)]))
  const shown = answer ?? f
  return {
    ...windowChoices(base, f),
    window: keys.includes('window') ? current : '',
    answer: shown ? { value: windowKey(shown.window), games: shown.games } : undefined,
    onWindow: (w) => set({ window: w === ALL_GAMES ? undefined : w }),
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
