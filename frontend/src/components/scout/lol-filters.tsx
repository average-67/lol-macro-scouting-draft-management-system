import { useNavigate, useSearch } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import type { WindowUsed } from '@/api/generated'
import { useFilters, useTeams } from '@/api/generated'
import { windowLabel } from '@/lib/window'
import { FilterPanel, type Field, type WindowChoice } from './filter-panel'

type Kind = 'window' | 'opponent' | 'side' | 'game'

/**
 * Click to filter: content that names a side or a game in the series sets the same URL value as the filter bar, so it shows as a chip there.
 * A second click clears it. Side and game exclude each other (the API refuses both), so setting one clears the other.
 */
export function FilterBy({ param, value, name, children, className }: { param: 'side' | 'game'; value: 'blue' | 'red' | number; name: string; children: ReactNode; className?: string }) {
  const search = useSearch({ from: '__root__' })
  const navigate = useNavigate()
  const on = search[param] === value
  const other = param === 'side' ? 'game' : 'side'
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={`Filter by ${name}`}
      title={on ? `Showing ${name} only: click to show all` : `Show ${name} only`}
      onClick={() => navigate({ to: '.', search: { ...search, [param]: on ? undefined : value, [other]: undefined } })}
      className={cn('cursor-pointer rounded-sm text-left underline decoration-dotted decoration-1 underline-offset-4 hover:text-foreground hover:decoration-solid focus-visible:outline-2 focus-visible:outline-ring', on && 'font-medium text-foreground decoration-solid', className)}
    >
      {children}
    </button>
  )
}

/** The League of Legends filter panel; each filter is shown only on pages whose endpoint accepts it, and all of them live in the URL. */
/** `defaultWindow`: the window this page reads when the URL has none (Start: all games); `quick`: All games and Recent sit in the bar. */
export function LolFilters({ kinds = ['window'], games, answer, macro, defaultWindow: pageDefault, quick }: { kinds?: Kind[]; games?: number; answer?: WindowUsed | null; macro?: boolean; defaultWindow?: string; quick?: boolean }) {
  const search = useSearch({ from: '__root__' })
  const navigate = useNavigate()
  const teams = useTeams()
  const filters = useFilters(search.team, { window: search.window ?? pageDefault })
  const f = filters.data?.status === 200 ? filters.data.data : undefined
  const set = (patch: Record<string, string | number | undefined>) => navigate({ to: '.', search: { ...search, ...patch } })
  const defaultWindow = pageDefault ?? f?.meta?.value ?? 'all'
  const current = search.window ?? defaultWindow
  const windows: WindowChoice[] = (f?.windows ?? []).map((w) => ({
    value: w.value,
    label: windowLabel(w.value, f),
    count: w.games,
    kind: w.kind,
    also: 'also' in w ? w.also : undefined,
  }))
  const patches = (f?.patches ?? []).map((x) => ({ value: x.patch, label: x.patch, count: x.games, scopes: [...x.seasons, ...x.events] }))
  const hidden = Object.fromEntries((f?.unavailable ?? []).map((w) => [w.value, w.games]))
  const isLast = current.startsWith('last-')
  const where = windowLabel(f?.window?.value ?? current, f)
  const unit = (n: number) => `${n} ${n === 1 ? 'game' : 'games'}`
  const met = new Map((f?.opponents ?? []).map((o) => [o.team, o.games]))
  const sideGames = new Map((macro ? f?.macro_sides : f?.sides)?.map((x) => [x.side as string, x.games]))
  const placeGames = new Map(f?.game_numbers?.map((x) => [x.game_number, x.games]))
  const fields: Field[] = []
  if (kinds.includes('opponent'))
    fields.push({
      key: 'opponent',
      label: 'Opponent',
      any: 'Any team',
      values: search.opponent ? [search.opponent] : [],
      choices: (teams.data?.status === 200 ? teams.data.data : []).filter((t) => t.slug !== search.team).map((t) => ({
        value: t.slug,
        label: t.name,
        note: (met.get(t.slug) ?? 0) >= 2 ? `${met.get(t.slug)} meetings` : undefined,
        // 0 games: never met, or one game, too few to cut by; the answers would ignore the opponent
        off: isLast ? 'Not with Last N games: pick a season, event or patch range first' : f?.opponents && !met.get(t.slug) ? `Under 2 meetings in ${where}` : undefined,
      })),
      onChange: (v) => set({ opponent: v[0] }),
    })
  if (kinds.includes('side'))
    fields.push({
      key: 'side',
      label: 'Side',
      any: 'Both',
      segmented: true,
      values: search.side ? [search.side] : [],
      choices: (['blue', 'red'] as const).map((v) => ({
        value: v,
        label: v === 'blue' ? 'Blue' : 'Red',
        note: sideGames.has(v) ? unit(sideGames.get(v)!) : undefined,
        off: search.game !== undefined && kinds.includes('game') ? 'Pick a side or a game in the series, not both' : f && !sideGames.has(v) ? `Under 2 ${v} side games in ${where}` : undefined,
      })),
      onChange: (v) => set({ side: v[0] }),
    })
  if (kinds.includes('game'))
    fields.push({
      key: 'game',
      label: 'Game in series',
      any: 'Any',
      segmented: true,
      values: search.game === undefined ? [] : [String(search.game)],
      choices: [1, 2, 3, 4, 5].map((n) => ({
        value: String(n),
        label: String(n),
        note: placeGames.has(n) ? unit(placeGames.get(n)!) : undefined,
        off: search.side && kinds.includes('side') ? 'Pick a side or a game in the series, not both' : f?.game_numbers && !placeGames.has(n) ? `Under 2 games at place ${n} of a series in ${where}` : undefined,
      })),
      onChange: (v) => set({ game: v[0] === undefined ? undefined : Number(v[0]) }),
    })
  const winCount = windows.find((w) => w.value === current || w.also?.includes(current))?.count
  return (
    <FilterPanel
      windows={windows}
      patches={patches}
      hidden={hidden}
      labelOf={(v) => windowLabel(v, f)}
      quick={quick}
      lastOff={search.opponent && kinds.includes('opponent') ? 'Not with an opponent: clear the opponent first' : undefined}
      window={current}
      answer={answer ?? f?.window}
      defaultWindow={defaultWindow}
      onWindow={(w) => set({ window: w === defaultWindow ? undefined : w })}
      fields={fields}
      total={games ?? (fields.every((x) => x.values.length === 0) ? winCount : undefined)}
      unit="games"
      onClear={() => set({ window: undefined, opponent: undefined, side: undefined, game: undefined })}
    />
  )
}
