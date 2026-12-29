import { keepPreviousData } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { type HistoryParams, useHistory } from '@/api/generated'
import { ErrorNotice } from '@/components/errors/error-notice'
import { Select } from '@/components/filters/filter-panel'
import { Block, Note } from '@/components/shared/layout'
import { useLinks } from '@/hooks/use-links'
import { usePageSearch, useTeamList } from '@/hooks/use-teams'
import type { PageSearch } from '@/lib/nav/page-search'
import { errorOf, ok } from '@/lib/query/api'
import { type HistoryOptions, historyOptions } from '@/lib/text/history-text'
import { SeriesCards } from './series-cards'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'

type Cut = Pick<PageSearch, 'matchVs' | 'matchPick'>
const NO_CUT: Cut = { matchVs: undefined, matchPick: undefined }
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

const cutOf = ({ matchVs, matchPick }: Cut, options?: HistoryOptions): Cut => {
  const known = (v?: string, list?: string[]) => (!list || (v && list.includes(v)) ? v : undefined)
  return {
    matchVs: known(matchVs, options?.opponents),
    matchPick: known(matchPick, options?.champions),
  }
}

const droppedOf = (asked: Cut, cut: Cut, name: (slug: string) => string) =>
  [
    asked.matchVs && !cut.matchVs && name(asked.matchVs),
    asked.matchPick && !cut.matchPick && asked.matchPick,
  ].filter(Boolean)

export function HistoryList({
  team,
  window,
  opponent,
  side,
  game,
  title,
  record = true,
}: HistoryListProps) {
  const search = usePageSearch()
  const { name } = useTeamList()
  const links = useLinks(team)
  const base = { window, opponent, side, game_number: game }
  const all = useHistory(team, base, KEEP)
  const known = ok(all.data)?.matches
  const options = historyOptions(known ?? [])
  const cut = cutOf(search, known && options)
  const dropped = known ? droppedOf(search, cut, name) : []
  const q = useHistory(
    team,
    {
      ...base,
      opponent: opponent ?? cut.matchVs,
      champion: cut.matchPick,
      how: cut.matchPick ? 'picked' : undefined,
    },
    KEEP,
  )
  const h = ok(q.data)
  const err = errorOf(q.data)
  const cuts = Object.values(cut).some(Boolean)
  const oneGame = !!(side || game || cut.matchPick)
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
          <span className="xn ml-auto">
            Won {h.series_record.count} of {h.series_record.total} series
          </span>
        )
      }
      lead="The latest five series first. Open one to see the whole match."
      sub="Counted from the recorded results. This is history, not a forecast."
      controls={filtered && <HistoryFilters cut={cut} options={offered} />}
    >
      {dropped.length > 0 && (
        <p className="mb-3 text-muted-foreground">
          No series with {dropped.join(' or ')} in this window, so that filter is off.
        </p>
      )}
      {q.isPending && <Skeleton role="status" aria-label="Loading" className="late-in h-40" />}
      {err && <ErrorNotice code={err.code} params={err.params} />}
      {h && h.matches.length === 0 && (
        <Note>
          {cuts || opponent
            ? 'No series match this filter in this window.'
            : 'No series in this window.'}
        </Note>
      )}
      {h && h.matches.length > 0 && (
        <SeriesCards
          matches={h.matches}
          linkOf={(s) => links.match(s.key, oneGame ? s.games[0]?.game_number : undefined)}
        />
      )}
    </Block>
  )
}

type HistoryFiltersProps = { cut: Cut; options: HistoryOptions }

function HistoryFilters({ cut, options }: HistoryFiltersProps) {
  const { name } = useTeamList()
  const navigate = useNavigate()
  const setCut = (next: Cut) =>
    void navigate({ to: '.', replace: true, search: (s) => ({ ...s, ...next }) })
  return (
    <>
      {options.opponents.length > 1 && (
        <Select
          label="Opponent"
          any="Any opponent"
          value={cut.matchVs ?? ''}
          options={options.opponents.map((o) => ({ value: o, label: name(o) }))}
          onChange={(v) => setCut({ matchVs: v || undefined })}
        />
      )}
      {options.champions.length > 1 && (
        <Select
          label="They picked"
          any="Any champion"
          value={cut.matchPick ?? ''}
          options={options.champions.map((c) => ({ value: c, label: c }))}
          onChange={(v) => setCut({ matchPick: v || undefined })}
        />
      )}
      {Object.values(cut).some(Boolean) && (
        <Button
          onClick={() => setCut(NO_CUT)}
          variant="outline"
          className="min-h-8 px-3 text-label max-md:min-h-11"
        >
          Clear
        </Button>
      )}
    </>
  )
}
