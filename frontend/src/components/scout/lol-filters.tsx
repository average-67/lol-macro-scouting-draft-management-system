import { useNavigate, useSearch } from '@tanstack/react-router'
import { useFilters, useTeams } from '@/api/generated'
import { windowLabel } from '@/lib/window'
import { FilterPanel, type Field, type WindowChoice } from './filter-panel'

type Kind = 'window' | 'opponent' | 'side' | 'game'

/** The League of Legends filter panel; each filter is shown only on pages whose endpoint accepts it, and all of them live in the URL. */
export function LolFilters({ kinds = ['window'], games }: { kinds?: Kind[]; games?: number }) {
  const search = useSearch({ from: '__root__' })
  const navigate = useNavigate()
  const teams = useTeams()
  const filters = useFilters(search.team)
  const f = filters.data?.status === 200 ? filters.data.data : undefined
  const set = (patch: Record<string, string | number | undefined>) => navigate({ to: '.', search: { ...search, ...patch } })
  const defaultWindow = f?.meta?.value ?? 'all'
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
  const fields: Field[] = []
  if (kinds.includes('opponent'))
    fields.push({
      key: 'opponent',
      label: 'Opponent',
      any: 'Any team',
      values: search.opponent ? [search.opponent] : [],
      choices: (teams.data?.status === 200 ? teams.data.data : []).filter((t) => t.slug !== search.team).map((t) => ({ value: t.slug, label: t.name, off: isLast ? 'Not with Last N games: pick a season, event or patch range first' : undefined })),
      onChange: (v) => set({ opponent: v[0] }),
    })
  if (kinds.includes('side'))
    fields.push({
      key: 'side',
      label: 'Side',
      any: 'Both',
      segmented: true,
      values: search.side ? [search.side] : [],
      choices: (['blue', 'red'] as const).map((v) => ({ value: v, label: v === 'blue' ? 'Blue' : 'Red', off: search.game !== undefined && kinds.includes('game') ? 'Pick a side or a game in the series, not both' : undefined })),
      onChange: (v) => set({ side: v[0] }),
    })
  if (kinds.includes('game'))
    fields.push({
      key: 'game',
      label: 'Game in series',
      any: 'Any',
      segmented: true,
      values: search.game === undefined ? [] : [String(search.game)],
      choices: [1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: String(n), off: search.side && kinds.includes('side') ? 'Pick a side or a game in the series, not both' : undefined })),
      onChange: (v) => set({ game: v[0] === undefined ? undefined : Number(v[0]) }),
    })
  const winCount = windows.find((w) => w.value === current || w.also?.includes(current))?.count
  return (
    <FilterPanel
      windows={windows}
      patches={patches}
      hidden={hidden}
      labelOf={(v) => windowLabel(v, f)}
      lastOff={search.opponent && kinds.includes('opponent') ? 'Not with an opponent: clear the opponent first' : undefined}
      window={current}
      defaultWindow={defaultWindow}
      onWindow={(w) => set({ window: w === defaultWindow ? undefined : w })}
      fields={fields}
      total={games ?? (fields.every((x) => x.values.length === 0) ? winCount : undefined)}
      unit="games"
      onClear={() => set({ window: undefined, opponent: undefined, side: undefined, game: undefined })}
    />
  )
}
