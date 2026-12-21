import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import type { MapKind, MapPhase } from '@/api/generated'
import { useMaps } from '@/api/generated'
import type { MapMode } from '@/components/map/map-explorer'
import { Body } from '@/components/map/vision-body'
import { KINDS, MODES, PHASES, type Side, SIDES } from '@/components/map/vision-data'
import { PageHead, Status } from '@/components/page-head/page-head'
import { Seg } from '@/components/shared/layout'
import { EmptyState } from '@/components/shared/section'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { windowLabel } from '@/lib/nav/window'
import { ok } from '@/lib/query/api'
import { gamesLabel } from '@/lib/text/format'

export const Route = createFileRoute('/teams/$team/maps')({
  validateSearch: pageSearch(...PAGE_KEYS.maps),
  component: Maps,
})

const KIND_OPTIONS = KINDS.map((k) => [k.value, k.label] as const)

function Maps() {
  const { team } = Route.useParams()
  const { window } = Route.useSearch()
  const navigate = useNavigate()
  const [kind, setKind] = useState<MapKind>('wards')
  const [side, setSide] = useState<Side>('all')
  const [mode, setMode] = useState<MapMode>('density')
  const [phase, setPhase] = useState<MapPhase>()
  const q = useMaps(team, kind, { window, phase })
  const m = ok(q.data)
  const info = KINDS.find((k) => k.value === kind)!
  const when = PHASES.find((x) => x.value === phase)
  // the default window is already all games, so the button only shows for a narrower one
  const widen =
    (window ?? 'all') === 'all'
      ? []
      : [
          {
            label: 'Show all games',
            run: () => navigate({ to: '.', search: (x) => ({ ...x, window: 'all' }) }),
          },
        ]
  return (
    <>
      <PageHead answer={m} filters={['window']} defaultWindow="all">
        <Seg label="Kind" options={KIND_OPTIONS} value={kind} onChange={setKind} />
        <Seg label="Side" options={SIDES} value={side} onChange={setSide} />
        <Seg label="View" options={MODES} value={mode} onChange={setMode} />
      </PageHead>
      <Status pending={q.isPending} res={q.data} />
      {m?.no_data && (
        <EmptyState
          what="No ward map for this window"
          why={`All ${m.no_data_games} of their games in ${windowLabel(m.window)} are from January to June 2026, when ward placements were undercounted in the source data, so no map is drawn. Pick a window that reaches past June 2026.`}
          remove={widen}
        />
      )}
      {m && !m.no_data && !!m.no_data_games && (
        <p className="mt-2 text-label text-faint">
          Wards are drawn for {m.team_games} of {gamesLabel(m.team_games + m.no_data_games)} in{' '}
          {windowLabel(m.window)}. The {gamesLabel(m.no_data_games)} from January to June 2026 are
          left out: ward placements were undercounted in the source data.
        </p>
      )}
      {m && !m.no_data && m.team.rows.length === 0 && phase && (
        <EmptyState
          what={`No ${info.noun} of theirs in ${when!.label.toLowerCase()} in ${gamesLabel(m.team_games)}`}
          why={`No map cell holds one of their ${info.noun} in ${when!.label.toLowerCase()} (${when!.span}) in ${windowLabel(m.window)}.`}
          remove={[{ label: 'Show the whole game', run: () => setPhase(undefined) }]}
        />
      )}
      {m && !m.no_data && m.team.rows.length === 0 && !phase && (
        <EmptyState
          what={`No ${info.noun} of theirs on the map in ${gamesLabel(m.team_games)}`}
          why={`No map cell holds one of their ${info.noun} in ${windowLabel(m.window)}. Use a wider window, such as a season or All games.`}
          remove={widen}
        />
      )}
      {m && !m.no_data && m.team.rows.length > 0 && (
        <Body m={m} kind={info} side={side} mode={mode} phase={phase} onPhase={setPhase} />
      )}
    </>
  )
}
