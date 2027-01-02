import { keepPreviousData } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { type HistoryParams, useHistory } from '@/api/generated'
import { FailedNote } from '@/components/errors/failed-note'
import { ClearAll } from '@/components/filters/filter-panel-parts'
import { Select } from '@/components/filters/select'
import { Block, Note } from '@/components/shared/layout/block'
import { useTop } from '@/components/shared/layout/use-top'
import { useLinks } from '@/hooks/address/use-links'
import { usePageSearch, useTeamList } from '@/hooks/data/use-teams'
import type { PageSearch } from '@/lib/nav/page-search'
import { ALL_GAMES } from '@/lib/nav/window'
import { errorOf, ok } from '@/lib/query/api'
import { shareText } from '@/lib/stats/shapes'
import { type HistoryOptions, historyOptions } from '@/lib/text/history-text'
import { Skeleton } from '@/components/ui/skeleton'
import { MatchRow } from './match-row'
import { MeetingCard } from './meeting-card'

type Cut = Pick<PageSearch, 'matchVs' | 'matchPick'>
const NO_CUT: Cut = { matchVs: undefined, matchPick: undefined }
const KEEP = { query: { placeholderData: keepPreviousData } }
const LATEST = 6

type EmptyLine = { filtered: boolean; team: string; opponent?: string; ever: boolean }

const emptyLine = ({ filtered, team, opponent, ever }: EmptyLine) => {
  if (filtered) return 'No series match this filter in this window.'
  if (!opponent) return 'No series in this window.'
  return ever
    ? `${team} and ${opponent} have not met.`
    : `No series against ${opponent} in this window.`
}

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
  const known = (v?: string, list?: { value: string }[]) =>
    !list || list.some((x) => x.value === v) ? v : undefined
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

type Asked = Pick<HistoryListProps, 'team' | 'window' | 'opponent' | 'side' | 'game'>

function useListed({ team, window, opponent, side, game }: Asked) {
  const search = usePageSearch()
  const { name } = useTeamList()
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
  const offered = opponent ? { ...options, opponents: [] } : options
  return { q, h: ok(q.data), cut, dropped, offered }
}

type HistoryStateProps = {
  pending: boolean
  failed: boolean
  res: ReturnType<typeof useListed>['q']['data']
  empty?: EmptyLine
}

function HistoryState({ pending, failed, res, empty }: HistoryStateProps) {
  const h = ok(res)
  return (
    <>
      {pending && <Skeleton role="status" aria-label="Loading" className="late-in h-40" />}
      {!h && (errorOf(res) || failed) && <FailedNote res={res} />}
      {h && empty && <Note>{emptyLine(empty)}</Note>}
    </>
  )
}

export function HistoryList({
  team,
  window,
  opponent,
  side,
  game,
  title,
  record = true,
}: HistoryListProps) {
  const { name } = useTeamList()
  const links = useLinks(team)
  const { q, h, cut, dropped, offered } = useListed({ team, window, opponent, side, game })
  const cuts = Object.values(cut).some(Boolean)
  const oneGame = !!(side || game || cut.matchPick)
  const { rows, toggle } = useTop('matches', h?.matches ?? [], LATEST)
  const filtered = offered.opponents.length > 1 || offered.champions.length > 1 || cuts
  const Card = opponent ? MeetingCard : MatchRow
  const empty =
    h?.matches.length === 0
      ? {
          filtered: oneGame || cuts,
          team: name(team),
          opponent: opponent && name(opponent),
          ever: !window || window === ALL_GAMES,
        }
      : undefined
  return (
    <Block
      mark="nexus"
      busy={q.isPlaceholderData}
      title={title}
      aside={record && h && h.matches.length > 0 && `Won ${shareText(h.series_record, 'series')}`}
      lead="The latest six series first. Each one opens the whole match."
      sub="Counted from the recorded results. This is history, not a forecast."
      controls={filtered && <HistoryFilters cut={cut} options={offered} />}
    >
      {dropped.length > 0 && (
        <p className="mb-3 text-muted-foreground">
          No series with {dropped.join(' or ')} in this window, so that filter is off.
        </p>
      )}
      <HistoryState pending={q.isPending} failed={q.isError} res={q.data} empty={empty} />
      <ul className="grid gap-1.5 @lg:grid-cols-2 @[54rem]:grid-cols-3">
        {rows.map((s) => (
          <li key={s.key}>
            <Card
              s={s}
              go={links.match(s.key, oneGame ? s.games[0]?.game_number : undefined)}
              team={team}
            />
          </li>
        ))}
      </ul>
      {toggle}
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
          value={cut.matchVs ?? ''}
          options={options.opponents.map((o) => ({ ...o, label: name(o.value) }))}
          onChange={(v) => setCut({ matchVs: v || undefined })}
        />
      )}
      {options.champions.length > 1 && (
        <Select
          label="Champion"
          value={cut.matchPick ?? ''}
          options={options.champions.map((c) => ({ ...c, label: c.value }))}
          onChange={(v) => setCut({ matchPick: v || undefined })}
        />
      )}
      {Object.values(cut).some(Boolean) && <ClearAll onClear={() => setCut(NO_CUT)} />}
    </>
  )
}
