import { motion } from 'motion/react'
import { Link, Outlet, useLocation, useMatch } from '@tanstack/react-router'
import { ChevronsUpDown } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useHealth } from '@/api/generated'
import { useLegacySearch } from '@/hooks/use-legacy-search'
import { usePageSearch, useTeamList } from '@/hooks/use-teams'
import { FEATURED, NAV, pageOf } from '@/lib/nav/nav'
import { searchFor } from '@/lib/nav/page-search'
import { ApiDownBanner } from '../errors/api-down'
import { Intro } from '../app/intro'
import { LICENCE, riotNotice } from '../report/report'
import { TeamDialogProvider, useChooseTeam } from './team-picker'
import { TeamTag } from './team-tag'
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

function Brand() {
  const { team } = useLegacySearch()
  return (
    <Link
      to="/teams/$team"
      params={{ team }}
      search={searchFor(undefined, usePageSearch() as Record<string, unknown>)}
      className="flex items-center gap-2.5 text-[15px] font-semibold"
    >
      <img src={`/logo-${APP.logo}.png`} alt="" className="logo-dark h-[30px]" />
      <img src={`/logo-${APP.logo}-light.png`} alt="" className="logo-light h-[30px]" />
      <span>{APP.name}</span>
    </Link>
  )
}

const SEEN = 'team-dialog-seen'

/** The first visit of a browser session opens the dialog on Start once the intro is over; later visits and reduced-motion users skip it. */
function FirstChoice({ ready }: { ready: boolean }) {
  const choose = useChooseTeam()
  const start = !!useMatch({ from: '/teams/$team/', shouldThrow: false })
  useEffect(() => {
    if (!ready || !start) return
    try {
      if (sessionStorage.getItem(SEEN)) return
      sessionStorage.setItem(SEEN, '1')
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    } catch {
      return
    }
    choose()
  }, [ready, start]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

/** Scouted team card: who and how many games; opens the team dialog. */
function TeamCard() {
  const { team: slug } = useLegacySearch()
  const { list, options } = useTeamList()
  const team = list.find((t) => t.slug === slug)
  const choose = useChooseTeam()
  const current = options.find((t) => t.slug === slug)
  return (
    <div className="rounded-lg border border-border bg-background/60 p-3">
      <div className="text-label text-faint">Scouting</div>
      <button
        type="button"
        onClick={choose}
        className="mt-1 flex w-full items-center justify-between gap-2 text-left hover:text-brand-2"
      >
        <TeamTag
          tag={current?.tag ?? slug}
          name={current?.name ?? slug}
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
  const { team } = useLegacySearch()
  const search = usePageSearch() as Record<string, unknown>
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
            params={{ team }}
            search={searchFor(pageOf(t.to), search)}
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
              params={{ team }}
              search={t.to.startsWith('/teams/') ? searchFor(pageOf(t.to), search) : undefined}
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
  const teams = useTeamList().options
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
