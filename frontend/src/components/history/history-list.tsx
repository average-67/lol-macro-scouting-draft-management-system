import { keepPreviousData } from '@tanstack/react-query'
import { useState } from 'react'
import { type HistoryParams, useHistory } from '@/api/generated'
import { ErrorNotice } from '@/components/errors/error-notice'
import { Select } from '@/components/filters/filter-panel'
import { Block, Note } from '@/components/shared/layout'
import { useTeamList } from '@/hooks/use-teams'
import { errorOf, ok } from '@/lib/query/api'
import { historyOptions } from '@/lib/text/history-text'
import { SeriesCards } from './series-cards'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'

type Cut = { opponent: string; champion: string }
const NO_CUT: Cut = { opponent: '', champion: '' }
const KEEP = { query: { placeholderData: keepPreviousData } }

type HistoryListProps = {
  team: string
  window?: string
  opponent?: string
  side?: HistoryParams['side']
  game?: number
  title: string
  record?: boolean
}

export function HistoryList(props: HistoryListProps) {
  return <FilteredHistory key={`${props.team} ${props.opponent}`} {...props} />
}

function FilteredHistory({
  team,
  window,
  opponent,
  side,
  game,
  title,
  record = true,
}: HistoryListProps) {
  const scope = `${window} ${side} ${game}`
  const [picked, setPicked] = useState({ scope, cut: NO_CUT })
  const cut = picked.scope === scope ? picked.cut : NO_CUT
  const base = { window, opponent, side, game_number: game }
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
      className="mt-(--g)"
      mark="sword"
      busy={q.isPlaceholderData}
      title={title}
      aside={
        record &&
        h &&
        h.matches.length > 0 && (
          <span className="font-label text-caption text-faint">
            Won {h.series_record.count} of {h.series_record.total} series
          </span>
        )
      }
      lead="The latest five series. The filters reach older ones."
      sub="Counted from the recorded results. This is history, not a forecast."
      controls={
        filtered && (
          <HistoryFilters
            cut={cut}
            setCut={(next) => setPicked({ scope, cut: next })}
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
            ? 'No series match this filter in this window.'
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
          any="Any opponent"
          value={cut.opponent}
          options={options.opponents.map((o) => ({ value: o, label: name(o) }))}
          onChange={(v) => setCut({ ...cut, opponent: v })}
        />
      )}
      {options.champions.length > 1 && (
        <Select
          label="They picked"
          any="Any champion"
          value={cut.champion}
          options={options.champions.map((c) => ({ value: c, label: c }))}
          onChange={(v) => setCut({ ...cut, champion: v })}
        />
      )}
      {cuts && (
        <Button
          onClick={() => setCut(NO_CUT)}
          variant="link"
          className="text-label max-md:min-h-11 max-md:px-2"
        >
          Clear
        </Button>
      )}
    </>
  )
}
