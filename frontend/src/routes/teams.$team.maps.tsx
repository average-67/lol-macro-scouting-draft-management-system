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
          why="Ward placements from January to June 2026 were undercounted in the source data, so no map is drawn. Pick a window that reaches past June 2026."
          remove={[
            {
              label: 'Show all games',
              run: () => navigate({ to: '.', search: (x) => ({ ...x, window: 'all' }) }),
            },
          ]}
        />
      )}
      {m && !m.no_data && m.team.rows.length === 0 && phase && (
        <EmptyState
          what={`No ${info.noun} of theirs in ${when!.label.toLowerCase()} in ${m.team_games} games`}
          why={`No map cell holds one of their ${info.noun} in ${when!.label.toLowerCase()} (${when!.span}) in ${windowLabel(m.window)}.`}
          remove={[{ label: 'Show the whole game', run: () => setPhase(undefined) }]}
        />
      )}
      {m && !m.no_data && m.team.rows.length === 0 && !phase && (
        <EmptyState
          what={`No ${info.noun} of theirs on the map in ${m.team_games} games`}
          why={`No map cell holds one of their ${info.noun} in ${windowLabel(m.window)}. Use a wider window, such as a season or All games.`}
          remove={[
            {
              label: 'Show all games',
              run: () => navigate({ to: '.', search: (x) => ({ ...x, window: 'all' }) }),
            },
          ]}
        />
      )}
      {m && !m.no_data && m.team.rows.length > 0 && (
        <Body m={m} kind={info} side={side} mode={mode} phase={phase} onPhase={setPhase} />
      )}
    </>
  )
}
