import { useState } from 'react'
import { type HistoryParams, type HistorySeries, useHistory } from '@/api/generated'
import { ErrorNotice } from '@/components/errors/error-notice'
import { Select } from '@/components/filters/filter-panel'
import { Block } from '@/components/shared/layout'
import { useTeamList } from '@/hooks/use-teams'
import { errorOf, ok } from '@/lib/query/api'
import { byEvent, historyOptions } from '@/lib/text/history-text'
import { SeriesRow } from './series-row'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'

type Cut = { opponent: string; champion: string }
const NO_CUT: Cut = { opponent: '', champion: '' }
const LIMIT = 5

type HistoryListProps = {
  team: string
  window?: string
  opponent?: string
  side?: HistoryParams['side']
  game?: number
  title: string
}

export function HistoryList({ team, window, opponent, side, game, title }: HistoryListProps) {
  const [cut, setCut] = useState<Cut>(NO_CUT)
  const base = { window, opponent, side, game_number: game }
  const all = useHistory(team, base)
  const q = useHistory(team, {
    ...base,
    opponent: opponent ?? (cut.opponent || undefined),
    champion: cut.champion || undefined,
    how: cut.champion ? 'picked' : undefined,
  })
  const options = historyOptions(ok(all.data)?.matches ?? [])
  const h = ok(q.data)
  const err = errorOf(q.data)
  const cuts = !!(cut.opponent || cut.champion)
  return (
    <Block
      className="mt-(--g)"
      title={title}
      aside={
        h &&
        h.matches.length > 0 && (
          <span className="font-label text-caption text-faint">
            Won {h.series_record.count} of {h.series_record.total} series
          </span>
        )
      }
      sub="Counted from the recorded results, newest series first. This is history, not a forecast."
    >
      <HistoryFilters
        cut={cut}
        setCut={setCut}
        options={opponent ? { ...options, opponents: [] } : options}
      />
      {q.isPending && <Skeleton role="status" aria-label="Loading" className="late-in mt-3 h-40" />}
      {err && <ErrorNotice code={err.code} params={err.params} />}
      {h && h.matches.length === 0 && (
        <p className="mt-3 text-muted-foreground">
          {cuts || opponent
            ? 'No series match this filter in this window.'
            : 'No series in this window.'}
        </p>
      )}
      {h && h.matches.length > 0 && <SeriesGroups matches={h.matches} team={team} />}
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
    <div className="flex flex-wrap items-center gap-2">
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
    </div>
  )
}

type SeriesGroupsProps = { matches: HistorySeries[]; team: string }

function SeriesGroups({ matches, team }: SeriesGroupsProps) {
  const [more, setMore] = useState(false)
  const shown = more ? matches : matches.slice(0, LIMIT)
  return (
    <>
      <div className="mt-3 space-y-3">
        {byEvent(shown).map(([event, rows]) => (
          <section key={event} className="overflow-hidden rounded-md">
            <h3 className="bg-raised px-3 py-4 text-center text-lg font-medium">{event}</h3>
            <ul>
              {rows.map((s) => (
                <SeriesRow key={s.key} s={s} team={team} />
              ))}
            </ul>
          </section>
        ))}
      </div>
      {matches.length > LIMIT && (
        <div className="mt-4 flex justify-center">
          <Button
            onClick={() => setMore(!more)}
            variant="secondary"
            className="min-h-11 px-8 text-label font-medium"
          >
            {more ? 'Show fewer' : `Show all matches (${matches.length})`}
          </Button>
        </div>
      )}
    </>
  )
}
