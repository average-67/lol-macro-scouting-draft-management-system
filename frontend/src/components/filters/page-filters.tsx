import { useNavigate } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import type { Filters, TeamEntry } from '@/api/generated'
import type { Answer } from '@/hooks/page-scope'
import { useFilters } from '@/api/generated'
import { usePageSearch, useRouteTeam, useTeamList } from '@/hooks/use-teams'
import type { PageSearch } from '@/lib/nav/page-search'
import { windowLabel } from '@/lib/nav/window'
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
  f?: Filters
  where: string
  both: boolean
  set: (patch: Patch) => void
}

const BOTH = 'Pick a side or a game in the series, not both'

const gamesText = (n: number) => `${n} ${n === 1 ? 'game' : 'games'}`

const vsField = (c: Ctx): Field => {
  const met = new Map((c.f?.opponents ?? []).map((o) => [o.team, o.played]))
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
        off: c.f?.opponents && !met.get(t.slug) ? `Under 2 meetings in ${c.where}` : undefined,
      })),
    onChange: (v) => c.set({ vs: v[0] }),
  }
}

const sideOff = (c: Ctx, side: string, played?: number) =>
  c.search.game !== undefined && c.both
    ? BOTH
    : c.f && played === undefined
      ? `Under 2 ${side} side games in ${c.where}`
      : undefined

const sideField = (c: Ctx): Field => {
  const played = new Map(c.f?.sides?.map((x) => [x.value as string, x.played]))
  return {
    key: 'side',
    label: 'Side',
    any: 'Both',
    segmented: true,
    values: c.search.side ? [c.search.side] : [],
    choices: (['blue', 'red'] as const).map((v) => ({
      value: v,
      label: v === 'blue' ? 'Blue' : 'Red',
      note: played.has(v) ? gamesText(played.get(v)!) : undefined,
      off: sideOff(c, v, played.get(v)),
    })),
    onChange: (v) => c.set({ side: v[0] as PageSearch['side'] }),
  }
}

const gameOff = (c: Ctx, n: number, played?: number) =>
  c.search.side && c.both
    ? BOTH
    : c.f?.slices && played === undefined
      ? `Under 2 games at place ${n} of a series in ${c.where}`
      : undefined

const gameField = (c: Ctx): Field => {
  const played = new Map(c.f?.slices?.map((x) => [x.value, x.played]))
  return {
    key: 'game',
    label: 'Game in series',
    any: 'Any',
    segmented: true,
    values: c.search.game === undefined ? [] : [String(c.search.game)],
    choices: [1, 2, 3, 4, 5].map((n) => ({
      value: String(n),
      label: String(n),
      note: played.has(n) ? gamesText(played.get(n)!) : undefined,
      off: gameOff(c, n, played.get(n)),
    })),
    onChange: (v) => c.set({ game: v[0] === undefined ? undefined : Number(v[0]) }),
  }
}

const BUILD: Record<Exclude<FilterKey, 'window'>, (c: Ctx) => Field> = {
  vs: vsField,
  side: sideField,
  game: gameField,
}

const windowsOf = (f?: Filters): WindowChoice[] =>
  (f?.windows ?? []).map((w) => ({
    value: w.value,
    label: windowLabel(w.value, f),
    count: w.played,
    kind: w.kind,
    also: w.also,
  }))

const patchesOf = (f?: Filters) =>
  (f?.patches ?? []).map((x) => ({
    value: x.patch,
    label: x.patch,
    count: x.played,
    scopes: [...x.seasons, ...x.events],
  }))

function usePanel({ keys, answer, defaultWindow: pageDefault, quick }: FilterProps): PanelProps {
  const team = useRouteTeam() ?? ''
  const search = usePageSearch()
  const navigate = useNavigate()
  const { list: teams } = useTeamList()
  const q = useFilters(
    team,
    { window: search.window ?? pageDefault },
    { query: { enabled: !!team } },
  )
  const f = ok(q.data)
  const defaultWindow = pageDefault ?? f?.meta?.value ?? 'all'
  const current = search.window ?? defaultWindow
  const set = (patch: Patch) => navigate({ to: '.', search: { ...search, ...patch } })
  const c: Ctx = {
    search,
    team,
    teams,
    f,
    where: windowLabel(f?.window ?? current, f),
    both: keys.includes('side') && keys.includes('game'),
    set,
  }
  const fields = keys.flatMap((k) => (k === 'window' ? [] : [BUILD[k](c)]))
  const winCount = f?.windows.find((w) => w.value === current || w.also?.includes(current))?.played
  const shown = answer ?? f
  return {
    windows: windowsOf(f),
    patches: patchesOf(f),
    unavailable: Object.fromEntries((f?.unavailable ?? []).map((w) => [w.value, w.played])),
    labelOf: (v) => windowLabel(v, f),
    quick,
    window: keys.includes('window') ? current : '',
    answer: shown ? { value: shown.window, games: shown.games } : undefined,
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
