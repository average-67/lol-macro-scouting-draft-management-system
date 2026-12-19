import { ChevronLeft, ChevronRight, Search } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { cn } from '@/lib/utils'
import { useLegacyNavigate, useLegacySearch } from '@/hooks/use-legacy-search'
import { NOT_IN_DATA, rememberMyTeam, useMyTeam } from '@/lib/teams/my-team'
import type { TeamOption } from '@/lib/teams/team-option'
import type { OffReason } from '@/hooks/page-scope'
import { leagueFirst, useTeamDialog, YOURS } from '../teams/team-dialog'
import { Select } from './filter-panel'
import { TeamTag } from './team-tag'

export type { TeamOption }
export type { TeamAsk } from '../teams/team-dialog'
export { TeamDialogProvider, useChooseTeam, useTeamDialog, YOURS } from '../teams/team-dialog'
export { TeamField } from '../teams/team-field'
export { NotInData, OpponentField, useVersus } from '../teams/team-picker'
export type { OffReason }
export { NOT_IN_DATA, rememberMyTeam, useMyTeam }

// one screen of cards: 3 x 3 from 480 px, 4 in one column on a phone, so the window never scrolls
const pageSize = () => (matchMedia('(min-width: 480px)').matches ? 9 : 4)

/** Search, league chips and one page of team cards, the current team first; pages instead of a scrolling list. */
export function TeamGrid({
  teams,
  current,
  onPick,
  autoFocus,
}: {
  teams: TeamOption[]
  current?: string
  onPick: (slug: string) => void
  autoFocus?: boolean
}) {
  const [q, setQ] = useState('')
  const [group, setGroup] = useState('All')
  const [page, setPage] = useState(0)
  const PAGE = pageSize()
  const groups = useMemo(() => ['All', ...new Set(teams.map((t) => t.group))], [teams])
  const ordered = useMemo(
    () => [
      ...teams.filter((t) => t.slug === current),
      ...teams.filter((t) => t.slug !== current && !t.off),
      ...teams.filter((t) => t.slug !== current && t.off),
    ],
    [teams, current],
  )
  const needle = q.trim().toLowerCase()
  const matches = ordered.filter(
    (t) =>
      (group === 'All' || t.group === group) &&
      `${t.name} ${t.tag} ${t.sub} ${t.tags?.join(' ') ?? ''}`.toLowerCase().includes(needle),
  )
  const pages = Math.max(1, Math.ceil(matches.length / PAGE))
  const at = Math.min(page, pages - 1)
  const shown = matches.slice(at * PAGE, (at + 1) * PAGE)
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex min-w-0 flex-1 basis-60 items-center gap-2 rounded-md border border-input bg-background px-3 py-1.5 focus-within:outline-2 focus-within:outline-ring">
          <Search aria-hidden className="size-4 shrink-0 text-faint" />
          <input
            autoFocus={autoFocus}
            value={q}
            onChange={(e) => (setQ(e.target.value), setPage(0))}
            placeholder="Search teams"
            aria-label="Search teams"
            className="w-full min-w-0 bg-transparent outline-none"
          />
        </label>
        {groups.length > 2 && (
          <div className="flex shrink-0 items-center gap-2 text-label text-muted-foreground max-sm:w-full">
            League
            <Select
              label="League"
              value={group === 'All' ? '' : group}
              any="All leagues"
              options={groups.filter((g) => g !== 'All').map((g) => ({ value: g, label: g }))}
              onChange={(v) => (setGroup(v || 'All'), setPage(0))}
            />
          </div>
        )}
      </div>
      <div className="mt-4 grid grid-cols-1 gap-2 min-[480px]:grid-cols-2 md:grid-cols-3">
        {shown.map((t) => {
          const on = t.slug === current
          return (
            <button
              key={t.slug}
              type="button"
              data-border="full"
              aria-pressed={on}
              aria-disabled={!!t.off}
              title={t.off}
              onClick={() => !t.off && onPick(t.slug)}
              className={cn(
                'lift flex min-w-0 flex-col gap-1.5 rounded-lg border p-3 text-left',
                on ? 'border-brand bg-card ring-1 ring-brand' : 'border-border bg-card',
                t.off && 'cursor-not-allowed opacity-45',
              )}
            >
              <span className="flex min-w-0 items-center gap-2">
                <TeamTag tag={t.tag} current={on} />
                <span className="min-w-0 font-medium leading-snug break-words">{t.name}</span>
                {on && (
                  <span className="ml-auto shrink-0 text-caption text-brand-2">Scouting now</span>
                )}
              </span>
              <span className="text-label text-muted-foreground">{t.sub}</span>
              {t.off && <span className="text-caption text-faint">{t.off}</span>}
              {!t.off &&
                t.tags?.map((x) => (
                  <span key={x} className="text-label text-faint">
                    {x}
                  </span>
                ))}
            </button>
          )
        })}
      </div>
      {shown.length === 0 && teams.length > 0 && (
        <p className="mt-3 text-muted-foreground">No team matches “{q}”.</p>
      )}
      {pages > 1 && (
        <nav
          aria-label="Team pages"
          className="mt-3 flex items-center justify-end gap-2 text-label text-muted-foreground"
        >
          <span aria-live="polite">
            {at * PAGE + 1}–{at * PAGE + shown.length} of {matches.length} teams
          </span>
          <button
            type="button"
            aria-label="Previous teams"
            disabled={at === 0}
            onClick={() => setPage(at - 1)}
            className="grid size-8 place-items-center rounded-md border border-border hover:bg-accent disabled:opacity-40"
          >
            <ChevronLeft aria-hidden className="size-4" />
          </button>
          <button
            type="button"
            aria-label="Next teams"
            disabled={at === pages - 1}
            onClick={() => setPage(at + 1)}
            className="grid size-8 place-items-center rounded-md border border-border hover:bg-accent disabled:opacity-40"
          >
            <ChevronRight aria-hidden className="size-4" />
          </button>
        </nav>
      )}
    </div>
  )
}

/** A page that needs an opponent and has none: what it is, the teams as a wide grid to pick from (greyed with `off`), and the same choice in the team dialog. */
export function NeedOpponent({
  what,
  title = YOURS,
  off,
  missing,
}: {
  what: string
  title?: string
  off?: OffReason
  missing?: string
}) {
  const search = useLegacySearch()
  const { team } = search
  const go = useLegacyNavigate()
  const { teams, ask } = useTeamDialog()
  const mine = useMyTeam()
  const remembered = teams.find((t) => t.slug === mine && t.slug !== team && !off?.(t.slug))
  // the team remembered on this device fills in by itself; the header's Change still picks another
  useEffect(() => {
    if (remembered) go({ ...search, opponent: remembered.slug }, { replace: true })
  }, [remembered?.slug]) // eslint-disable-line react-hooks/exhaustive-deps
  const set = (opponent: string) => {
    rememberMyTeam(opponent)
    go({ ...search, opponent })
    // this panel disappears with the pick; keep keyboard focus on the page instead of dropping it
    const main = document.querySelector<HTMLElement>('main')
    if (main) {
      main.tabIndex = -1
      main.focus({ preventScroll: true })
    }
  }
  const shown = leagueFirst(teams, team).map((t) => ({ ...t, off: off?.(t.slug) }))
  return (
    <section
      aria-label="Pick your team"
      className="mt-8 rounded-lg border border-border bg-card p-5 shadow-1"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-[65ch]">
          <h2 className="text-section font-semibold">Pick your team</h2>
          <p className="mt-1 text-muted-foreground">{what}</p>
        </div>
        <button
          type="button"
          onClick={() => ask({ title, current: search.opponent, exclude: team, off, onPick: set })}
          className="rounded-md bg-primary px-4 py-2 font-medium text-primary-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-ring"
        >
          {title}
        </button>
      </div>
      <div className="mt-5">
        <TeamGrid teams={shown} onPick={set} />
      </div>
      {missing && (
        <p className="mt-4 text-muted-foreground">
          {missing}{' '}
          <button
            type="button"
            onClick={() => rememberMyTeam(NOT_IN_DATA)}
            className="font-medium text-accent-text underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
          >
            My team is not in the data
          </button>
        </p>
      )}
    </section>
  )
}
