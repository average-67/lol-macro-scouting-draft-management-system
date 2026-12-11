import { useNavigate, useSearch } from '@tanstack/react-router'
import { useFilters, useTeams } from '@/api/generated'
import { windowLabel } from '@/lib/window'
import { FilterBar, type FilterField } from './filter-bar'

type Kind = 'window' | 'opponent' | 'side' | 'game'

/** The League of Legends filters, each shown only on pages whose endpoint accepts it; all of them live in the URL. */
export function LolFilters({ kinds = ['window'] }: { kinds?: Kind[] }) {
  const search = useSearch({ from: '__root__' })
  const navigate = useNavigate()
  const teams = useTeams()
  const filters = useFilters(search.team)
  const f = filters.data?.status === 200 ? filters.data.data : undefined
  const list = teams.data?.status === 200 ? teams.data.data : []
  const set = (patch: Record<string, string | number | undefined>) => navigate({ to: '.', search: { ...search, ...patch } })
  const current = search.window ?? f?.meta?.value ?? 'all'
  const windows = f?.windows ?? []
  const isSeason = (v: string) => /^\d{4}$/.test(v)
  const isPatch = (v: string) => v.startsWith('patches-')
  const part = (pick: (v: string) => boolean) => windows.filter((w) => pick(w.value)).map((w) => ({ value: w.value, label: windowLabel(w.value, f), count: w.games }))
  const group = (key: string, label: string, options: ReturnType<typeof part>, any: string): FilterField => ({
    key,
    label,
    options,
    any,
    value: options.some((o) => o.value === current) ? current : undefined,
    onChange: (v) => set({ window: v ?? 'all' }),
  })
  const fields: FilterField[] = []
  if (kinds.includes('window') && f) {
    fields.push(group('season', 'Season', part(isSeason), 'All seasons'))
    fields.push(group('event', 'Event', part((v) => !isSeason(v) && !isPatch(v) && v !== 'all'), 'All events'))
    const patch = part(isPatch)
    if (patch.length) fields.push(group('patch', 'Patches', patch, 'Any'))
  }
  if (kinds.includes('opponent'))
    fields.push({
      key: 'opponent',
      label: 'Against',
      any: 'Any team',
      value: search.opponent,
      options: list.filter((t) => t.slug !== search.team).map((t) => ({ value: t.slug, label: t.name, count: t.games })),
      onChange: (v) => set({ opponent: v }),
    })
  if (kinds.includes('side'))
    fields.push({
      key: 'side',
      label: 'Side',
      any: 'Both',
      segmented: true,
      value: search.side,
      options: [{ value: 'blue', label: 'Blue' }, { value: 'red', label: 'Red' }],
      onChange: (v) => set({ side: v }),
    })
  if (kinds.includes('game'))
    fields.push({
      key: 'game',
      label: 'Series game',
      any: 'Any',
      segmented: true,
      value: search.game === undefined ? undefined : String(search.game),
      options: [1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: String(n) })),
      onChange: (v) => set({ game: v === undefined ? undefined : Number(v) }),
    })
  return (
    <FilterBar
      fields={fields}
      onReset={() => set({ window: f?.meta?.value, opponent: undefined, side: undefined, game: undefined, role: undefined, gone: undefined })}
    />
  )
}
