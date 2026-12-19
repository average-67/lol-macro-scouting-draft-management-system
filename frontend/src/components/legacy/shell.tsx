import { motion } from 'motion/react'
import { Link, Outlet, useLocation, useNavigate, useSearch } from '@tanstack/react-router'
import { ChevronsUpDown, Swords } from 'lucide-react'
import { type ReactNode, useEffect, useState } from 'react'
import type { ScopeOut } from '@/api/generated'
import { useFilters, useHealth, useTeams } from '@/api/generated'
import { teamTag } from '@/lib/teams/team-tag'
import { windowLabel } from '@/lib/nav/window'
import { ApiDownBanner, ErrorNotice } from './error-screens'
import { Intro } from '../app/intro'
import { LICENCE, riotNotice } from '../report/report'
import { TeamDialogProvider, useTeamDialog } from './team-picker'
import { TeamTag } from './team-tag'
import type { TeamOption } from './team-picker'
import { ThemeToggle } from '../app/theme-toggle'

// One key for "my team" in the whole app: the Draft board's older key moves over once.
try {
  const old = localStorage.getItem('draftbook-own-team')
  if (old) {
    if (!localStorage.getItem('my-team')) localStorage.setItem('my-team', old)
    localStorage.removeItem('draftbook-own-team')
  }
} catch {
  // storage off: nothing to move
}

const APP = {
  name: 'Draftbook',
  logo: 'lol',
  credit: 'League of Legends and its images (Data Dragon) belong to Riot Games.',
}

/** Side navigation, the same in both apps: the category's headline tools first, then report, compare and about. */
const FEATURED = [
  { to: '/draft', label: 'Draft board', sub: 'Fearless draft organizer', icon: Swords },
] as const
const NAV = [
  {
    group: 'Scout',
    items: [
      { to: '/', label: 'Start' },
      { to: '/players', label: 'Players' },
      { to: '/jungle', label: 'Jungle' },
      { to: '/objectives', label: 'Objectives' },
      { to: '/maps', label: 'Vision and fights' },
      { to: '/economy', label: 'Economy' },
    ],
  },
  {
    group: 'Prepare',
    items: [
      { to: '/matchup', label: 'Head to head' },
      { to: '/report', label: 'Match report' },
    ],
  },
  {
    group: 'Help',
    items: [
      { to: '/accuracy', label: 'Accuracy' },
      { to: '/about', label: 'About' },
    ],
  },
] as const
const TABS: readonly { to: string; label: string }[] = [
  ...FEATURED,
  ...NAV.flatMap((g) => [...g.items]),
]

function Brand() {
  const search = useSearch({ from: '__root__' })
  return (
    <Link to="/" search={search} className="flex items-center gap-2.5 text-[15px] font-semibold">
      <img src={`/logo-${APP.logo}.png`} alt="" className="logo-dark h-[30px]" />
      <img src={`/logo-${APP.logo}-light.png`} alt="" className="logo-light h-[30px]" />
      <span>{APP.name}</span>
    </Link>
  )
}

function useScouting() {
  const search = useSearch({ from: '__root__' })
  const teams = useTeams()
  const list = teams.data?.status === 200 ? teams.data.data : []
  const filters = useFilters(search.team)
  const f = filters.data?.status === 200 ? filters.data.data : undefined
  const team = list.find((t) => t.slug === search.team)
  // Start opens on all games; every other page on the team's default window
  const start = useLocation({ select: (l) => l.pathname === '/' })
  const window = search.window ?? (start ? 'all' : (f?.meta?.value ?? 'all'))
  return { search, list, f, team, window }
}

/** The team chooser's cards: tag, name, sample and plain text facts; no logos. */
export function useTeamOptions(): TeamOption[] {
  const { list } = useScouting()
  return list.map((t) => {
    const [league, event] = (t.events.at(-1) ?? 'Other').split(' - ')
    return {
      slug: t.slug,
      name: t.name,
      tag: t.tag || teamTag(t.name),
      sub: t.season ? `${t.played} games in Season ${t.season}` : `${t.played} games`,
      group: league,
      tags: event ? [league, event] : [league],
    }
  })
}

/** One team's chooser option (tag, name, sample) by slug. */
export function useTeamOption(slug?: string): TeamOption | undefined {
  return useTeamOptions().find((t) => t.slug === slug)
}

/** Opens the one team dialog for the scouted team; a pick keeps the page and resets the window. */
export function useChooseTeam() {
  const { search } = useScouting()
  const navigate = useNavigate()
  const { ask } = useTeamDialog()
  return () =>
    ask({
      title: 'Who are you preparing for?',
      hint: 'Every page then scouts this team.',
      current: search.team,
      onPick: (team) =>
        navigate({
          to: '.',
          search: {
            ...search,
            team,
            window: undefined,
            opponent: search.opponent === team ? undefined : search.opponent,
          },
        }),
    })
}

const SEEN = 'team-dialog-seen'

/** The first visit of a browser session opens the dialog on Start once the intro is over; later visits and reduced-motion users skip it. */
function FirstChoice({ ready }: { ready: boolean }) {
  const choose = useChooseTeam()
  const path = useLocation({ select: (l) => l.pathname })
  useEffect(() => {
    if (!ready || path !== '/') return
    try {
      if (sessionStorage.getItem(SEEN)) return
      sessionStorage.setItem(SEEN, '1')
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    } catch {
      return
    }
    choose()
  }, [ready, path]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

/** Scouted team card: who and how many games; opens the team dialog. */
function TeamCard() {
  const { search, team } = useScouting()
  const choose = useChooseTeam()
  const options = useTeamOptions()
  const current = options.find((t) => t.slug === search.team)
  return (
    <div className="rounded-lg border border-border bg-background/60 p-3">
      <div className="text-label text-faint">Scouting</div>
      <button
        type="button"
        onClick={choose}
        className="mt-1 flex w-full items-center justify-between gap-2 text-left hover:text-brand-2"
      >
        <TeamTag
          tag={current?.tag ?? search.team}
          name={current?.name ?? search.team}
          current
          className="text-section font-semibold"
        />
        <ChevronsUpDown className="size-4 shrink-0 text-faint" />
      </button>
      {/* the line keeps its room while the list loads, so the navigation below does not move */}
      <div className="min-h-5 text-label text-muted-foreground">
        {team &&
          (team.season ? `${team.played} games in Season ${team.season}` : `${team.played} games`)}
      </div>
    </div>
  )
}

const GLIDE = { type: 'spring', stiffness: 520, damping: 42 } as const

/** Each route enters with a short slide; filter changes keep the same path, so they do not replay it. */
function Page() {
  const path = useLocation({ select: (l) => l.pathname })
  return (
    <div key={path} className="page-in">
      <Outlet />
    </div>
  )
}

function NavLinks({ row }: { row?: boolean }) {
  const search = useSearch({ from: '__root__' })
  return (
    <nav
      className={
        row
          ? 'flex gap-1 overflow-x-auto whitespace-nowrap [mask-image:linear-gradient(to_right,black_85%,transparent)]'
          : 'space-y-4'
      }
    >
      <div className={row ? 'contents' : 'space-y-1.5'}>
        {FEATURED.map((t) => (
          <Link
            key={t.to}
            to={t.to}
            search={search}
            data-border="full"
            className={
              row
                ? 'lift flex items-center gap-1.5 rounded-md border border-border bg-card px-2 py-1.5 font-medium text-foreground shadow-1'
                : 'lift flex items-center gap-3 rounded-lg border border-border bg-card px-3 py-2.5 shadow-1'
            }
            activeProps={{ className: 'border-brand bg-accent-tint' }}
          >
            <t.icon className="size-4 shrink-0 text-brand" />
            <span className="min-w-0">
              <span className="block font-semibold text-foreground">{t.label}</span>
              {!row && <span className="block truncate text-caption text-faint">{t.sub}</span>}
            </span>
          </Link>
        ))}
      </div>
      {NAV.map((g) => (
        <div key={g.group} className={row ? 'contents' : ''}>
          {!row && <div className="mb-1 px-2 text-label text-faint">{g.group}</div>}
          {g.items.map((t) => (
            <Link
              key={t.to}
              to={t.to}
              search={search}
              className="nav-item relative flex items-center gap-2.5 rounded-md px-2 py-1.5 text-muted-foreground hover:text-foreground"
              activeProps={{ className: 'text-foreground' }}
              activeOptions={{ exact: true, includeSearch: false }}
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId={row ? 'nav-ind-row' : 'nav-ind'}
                      className="nav-ind"
                      transition={GLIDE}
                    />
                  )}
                  <span className="relative">{t.label}</span>
                </>
              )}
            </Link>
          ))}
        </div>
      ))}
    </nav>
  )
}

export function AppShell() {
  const teams = useTeamOptions()
  const [introDone, setIntroDone] = useState(false)
  const health = useHealth({ query: { staleTime: Infinity } })
  const cut = health.data?.status === 200 ? health.data.data : undefined
  return (
    <TeamDialogProvider teams={teams}>
      <div className="flex min-h-svh">
        <Intro name={APP.name} logo={APP.logo} onDone={() => setIntroDone(true)} />
        <FirstChoice ready={introDone} />
        <aside className="sticky top-0 hidden h-svh w-[248px] shrink-0 flex-col gap-5 overflow-y-auto border-r border-border bg-card px-4 py-5 lg:flex print:hidden">
          <Brand />
          <TeamCard />
          <NavLinks />
          <div className="mt-auto flex justify-end">
            <ThemeToggle />
          </div>
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-10 border-b border-border bg-card lg:hidden print:hidden">
            <div className="flex items-center justify-between gap-3 px-4 py-2">
              <Brand />
              <ThemeToggle />
            </div>
            <div className="px-4 pb-2">
              <TeamCard />
            </div>
            <div className="px-2 pb-2">
              <NavLinks row />
            </div>
          </header>
          <main className="mx-auto min-h-svh w-full max-w-[1180px] flex-1 px-6 pt-7 pb-16 lg:px-10">
            <ApiDownBanner />
            <Page />
          </main>
          <footer className="space-y-1.5 border-t border-border px-6 py-5 text-label text-muted-foreground lg:px-10 print:hidden [&_p]:max-w-[100ch]">
            <p>{riotNotice(APP.name)}</p>
            <p>
              {APP.credit} {LICENCE}
            </p>
            <p className="text-faint">
              By average-67, not affiliated with Cloud9, JetBrains or GRID. Player countries:
              Liquipedia, CC BY-SA 3.0.{' '}
              {cut && cut.status === 'ok'
                ? `Data up to ${cut.data_cut.replace(' - ', ' ')}: ${cut.played.toLocaleString('en-US')} games, ${cut.teams.toLocaleString('en-US')} teams.`
                : cut
                  ? 'No data loaded.'
                  : null}
            </p>
          </footer>
        </div>
      </div>
    </TeamDialogProvider>
  )
}

/** Page head: what this page is and over which games; the window and its count come from the answer's `window` echo, never from a guess. Page controls on the right. */
/** `plain`: a page about the app or the whole league, so no team or window line. `fixed`: the page reads its own window, so no fallback note. */
export function PageHead({
  games,
  answer,
  children,
  title,
  plain,
  fixed,
}: {
  games?: number
  answer?: ScopeOut | null
  children?: ReactNode
  title?: string
  plain?: boolean
  fixed?: boolean
}) {
  const { search, f, team, window } = useScouting()
  const path = useLocation({ select: (l) => l.pathname })
  const tab = TABS.find((t) => t.to === path)
  const used = answer?.window ?? window
  const count = games ?? answer?.played
  // the API answers in another window when the team or the opponent has too few games in the asked one; a default the coach did not pick is no ask
  const asked =
    search.window && !fixed
      ? f?.windows?.find((w) => w.value === window || w.also?.includes(window))
      : undefined
  const swapped = answer && asked && ![asked.value, ...(asked.also ?? [])].includes(answer.window)
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
      <div>
        <h1 className="text-page leading-tight font-semibold tracking-[-0.02em]">
          {title ?? tab?.label}
        </h1>
        {!plain && (
          <p className="mt-0.5 text-muted-foreground">
            {[
              title ? undefined : (team?.name ?? search.team),
              windowLabel(used, f),
              count === undefined ? undefined : `${count} games`,
            ]
              .filter(Boolean)
              .join(', ')}
          </p>
        )}
        {swapped && (
          <p className="mt-0.5 text-label text-faint">
            Using {windowLabel(used, f)}: {windowLabel(window, f)} has too few games for this team
            or the opponent.
          </p>
        )}
      </div>
      {children && <div className="no-print flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  )
}

/** Loading and error in one place, from the API's ErrorOut codes and params; `res` is the query's data (status and body). */
export function Status({
  pending,
  res,
}: {
  pending: boolean
  res?: { status: number; data: unknown }
}) {
  if (pending)
    return (
      <div
        role="status"
        aria-label="Loading"
        className="mt-10 h-24 animate-pulse rounded-lg bg-accent-tint"
      />
    )
  if (res && res.status !== 200) {
    const e = res.data as { code?: string; params?: Record<string, string | number> }
    return <ErrorNotice code={e.code} params={e.params} />
  }
  return null
}
