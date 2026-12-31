import { withLeague } from '@/components/shared/pictures/league'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { MapKind, type MapOut, useMaps } from '@/api/generated'
import { Body } from '@/components/map/vision/vision-body'
import type { MapMode } from '@/components/map/map-explorer'
import { KINDS, MODES, PHASES } from '@/components/map/vision/vision-data'
import { PageHead, Status } from '@/components/page-head/page-head'
import { Seg } from '@/components/shared/layout/block'
import { EmptyState } from '@/components/shared/layout/section'
import { pageSearch, PAGE_KEYS, type PageSearch } from '@/lib/nav/page-search'
import { windowLabel } from '@/lib/nav/window'
import { ok } from '@/lib/query/api'
import { unitCount } from '@/lib/text/units'

export const Route = createFileRoute('/teams/$team/maps')({
  validateSearch: pageSearch(...PAGE_KEYS.maps),
  component: Maps,
})

const KIND_OPTIONS = KINDS.map((k) => [k.value, k.label] as const)

type ControlsProps = {
  kind: MapKind
  mode: MapMode
  set: (patch: PageSearch) => void
}

function Controls({ kind, mode, set }: ControlsProps) {
  return (
    <>
      <Seg
        label="Kind"
        options={KIND_OPTIONS}
        value={kind}
        onChange={(v) => set({ kind: v === MapKind.wards ? undefined : v })}
      />
      <Seg
        label="View"
        options={MODES.map(([mode, text]) => [mode, withLeague(text)] as const)}
        value={mode}
        onChange={(v) => set({ view: v === 'density' ? undefined : v })}
      />
    </>
  )
}

const leftNote = (m: MapOut) =>
  m.no_data_games
    ? `Wards of ${m.team_games} of ${unitCount(m.team_games + m.no_data_games)}; those from January to June 2026 were undercounted in the source data and are left out.`
    : undefined

type Asked = { kind: MapKind; phase?: string }

function useAnswered(asked: Asked, waiting: boolean) {
  const [shown, setShown] = useState(asked)
  if (!waiting && (shown.kind !== asked.kind || shown.phase !== asked.phase)) setShown(asked)
  return {
    info: KINDS.find((k) => k.value === shown.kind)!,
    when: PHASES.find((x) => x.value === shown.phase),
  }
}

type NoMapProps = ReturnType<typeof useAnswered> & {
  m: MapOut
  widen: { label: string; run: () => void }[]
  onWhole: () => void
}

function NoMap({ m, info, when, widen, onWhole }: NoMapProps) {
  if (m.no_data)
    return (
      <EmptyState
        what="No ward map for this window"
        why={`All ${m.no_data_games} of their games in ${windowLabel(m.window)} are from January to June 2026, when ward placements were undercounted in the source data, so no map is drawn. Choose a window that reaches past June 2026.`}
        remove={widen}
      />
    )
  if (m.team.rows.length > 0) return null
  if (when)
    return (
      <EmptyState
        what={`No ${info.noun} of theirs in ${when.label.toLowerCase()} in ${unitCount(m.team_games)}`}
        why={`No map cell holds one of their ${info.noun} in ${when.label.toLowerCase()} (${when.span}) in ${windowLabel(m.window)}.`}
        remove={[{ label: 'Show the whole game', run: onWhole }]}
      />
    )
  return (
    <EmptyState
      what={`No ${info.noun} of theirs on the map in ${unitCount(m.team_games)}`}
      why={`No map cell holds one of their ${info.noun} in ${windowLabel(m.window)}. Use a wider window, such as a season or All games.`}
      remove={widen}
    />
  )
}

function Maps() {
  const { team } = Route.useParams()
  const {
    window,
    kind = MapKind.wards,
    side = 'all',
    view: mode = 'density',
    phase,
  } = Route.useSearch()
  const navigate = useNavigate()
  const set = (patch: PageSearch) =>
    navigate({ to: '.', search: (x) => ({ ...x, ...patch }), resetScroll: false })
  const q = useMaps(team, kind, { window, phase })
  const m = ok(q.data)
  const { info, when } = useAnswered({ kind, phase }, q.isPlaceholderData)
  const widen =
    (window ?? 'all') === 'all'
      ? []
      : [
          {
            label: 'Show all games',
            run: () => set({ window: 'all' }),
          },
        ]
  return (
    <>
      <PageHead
        answer={m}
        detail={m && m.team_games + (m.no_data_games ?? 0)}
        filters={['window', 'side']}
        sub="Where they ward and fight, for each part of the game."
      >
        <Controls kind={kind} mode={mode} set={set} />
      </PageHead>
      <Status pending={q.isPending} res={q.data} />
      {m && (
        <NoMap
          m={m}
          info={info}
          when={when}
          widen={widen}
          onWhole={() => set({ phase: undefined })}
        />
      )}
      {m && !m.no_data && m.team.rows.length > 0 && (
        <Body
          m={m}
          kind={info}
          side={side}
          mode={mode}
          phase={phase}
          onPhase={(p) => set({ phase: p })}
          note={leftNote(m)}
        />
      )}
    </>
  )
}
