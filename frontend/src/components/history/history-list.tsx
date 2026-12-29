import { keepPreviousData } from '@tanstack/react-query'
import { useState } from 'react'
import { useHistory } from '@/api/generated'
import { ErrorNotice } from '@/components/errors/error-notice'
import { ClearAll } from '@/components/filters/filter-panel-parts'
import { Select } from '@/components/filters/select'
import { Block, Note } from '@/components/shared/layout'
import { useTeamList } from '@/hooks/use-teams'
import { errorOf, ok } from '@/lib/query/api'
import { historyOptions } from '@/lib/text/history-text'
import { SeriesCards } from './series-cards'
import { Skeleton } from '@/components/ui/skeleton'

type Cut = { opponent: string; champion: string }
const NO_CUT: Cut = { opponent: '', champion: '' }
const KEEP = { query: { placeholderData: keepPreviousData } }

type HistoryListProps = {
  team: string
  window?: string
  opponent?: string
  title: string
}

export function HistoryList(props: HistoryListProps) {
  return <FilteredHistory key={`${props.team} ${props.opponent}`} {...props} />
}

function FilteredHistory({ team, window, opponent, title }: HistoryListProps) {
  const [picked, setPicked] = useState({ window, cut: NO_CUT })
  const cut = picked.window === window ? picked.cut : NO_CUT
  const base = { window, opponent }
  const all = useHistory(team, base, KEEP)
  const q = useHistory(
    team,
    {
      ...base,
      opponent: opponent ?? (cut.opponent || undefined),
      champion: cut.champion || undefined,
      how: cut.champion ? 'picked' : undefined,
    },
    KEEP,
  )
  const options = historyOptions(ok(all.data)?.matches ?? [])
  const h = ok(q.data)
  const err = errorOf(q.data)
  const cuts = !!(cut.opponent || cut.champion)
  const offered = opponent ? { ...options, opponents: [] } : options
  const filtered = offered.opponents.length > 1 || offered.champions.length > 1 || cuts
  return (
    <Block
      mark="nexus"
      busy={q.isPlaceholderData}
      title={title}
      lead="The latest five series. The filters reach older ones."
      sub="Counted from the recorded results. This is history, not a forecast."
      controls={
        filtered && (
          <HistoryFilters
            cut={cut}
            setCut={(next) => setPicked({ window, cut: next })}
            options={offered}
          />
        )
      }
    >
      {q.isPending && <Skeleton role="status" aria-label="Loading" className="late-in h-40" />}
      {err && <ErrorNotice code={err.code} params={err.params} />}
      {h && h.matches.length === 0 && (
        <Note>
          {cuts || opponent
            ? opponent && !cuts
              ? 'They have not met in this window, so there are no bans against each other to show.'
              : 'No series match this filter in this window.'
            : 'No series in this window.'}
        </Note>
      )}
      {h && h.matches.length > 0 && <SeriesCards matches={h.matches} team={team} />}
    </Block>
  )
}

type Options = ReturnType<typeof historyOptions>

type HistoryFiltersProps = {
  cut: Cut
  setCut: (cut: Cut) => void
  options: Options
}

function HistoryFilters({ cut, setCut, options }: HistoryFiltersProps) {
  const { name } = useTeamList()
  const cuts = !!(cut.opponent || cut.champion)
  return (
    <>
      {options.opponents.length > 1 && (
        <Select
          label="Opponent"
          value={cut.opponent}
          options={options.opponents.map((o) => ({ value: o, label: name(o) }))}
          onChange={(v) => setCut({ ...cut, opponent: v })}
        />
      )}
      {options.champions.length > 1 && (
        <Select
          label="They picked"
          value={cut.champion}
          options={options.champions.map((c) => ({ value: c, label: c }))}
          onChange={(v) => setCut({ ...cut, champion: v })}
        />
      )}
      {cuts && <ClearAll onClear={() => setCut(NO_CUT)} />}
    </>
  )
}
