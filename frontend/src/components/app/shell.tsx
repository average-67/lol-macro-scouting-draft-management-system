import { Link, Outlet } from '@tanstack/react-router'
import { ChevronsUpDown, Menu, X } from 'lucide-react'
import { useState, type MouseEvent } from 'react'
import { FEATURED, NAV, pageOf, UNSCOUTED } from '@/lib/nav/nav'
import { searchFor, type PageSearch } from '@/lib/nav/page-search'
import { getSavedTeam } from '@/lib/teams/saved-team'
import { teamTag } from '@/lib/teams/team-tag'
import { riotNotice } from '@/lib/text/notices'
import { ApiDownBanner } from '@/components/errors/api-down'
import { Button } from '@/components/ui/button'
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar'
import { Intro } from './intro'
import { TeamDialogProvider, useChooseTeam } from '@/components/teams/team-dialog'
import { TeamTag } from '@/components/teams/team-tag'
import { ThemeToggle } from './theme-toggle'
import { usePageSearch, useRouteTeam, useTeamList } from '@/hooks/use-teams'

const APP = {
  name: 'Draftbook',
  logo: 'lol',
}

const FOOTER = [
  { to: '/about', label: 'About' },
  { to: '/privacy', label: 'Privacy' },
  { to: '/terms', label: 'Terms' },
] as const

function useNavTeam() {
  return useRouteTeam() ?? getSavedTeam() ?? undefined
}

function Brand() {
  const team = useNavTeam()
  const search = searchFor(undefined, usePageSearch())
  const className = 'flex items-center gap-2.5 pl-1 text-[18px] font-semibold'
  const mark = (
    <>
      <img src={`/logo-${APP.logo}.png`} alt="" className="logo-dark h-[36px]" />
      <img src={`/logo-${APP.logo}-light.png`} alt="" className="logo-light h-[36px]" />
      <span>{APP.name}</span>
    </>
  )
  return team ? (
    <Link to="/teams/$team" params={{ team }} search={search} className={className}>
      {mark}
    </Link>
  ) : (
    <Link to="/" className={className}>
      {mark}
    </Link>
  )
}

function TeamCard({ team, onPicked }: { team: string; onPicked?: () => void }) {
  const current = useTeamList().options.find((t) => t.slug === team)
  const choose = useChooseTeam(onPicked)
  return (
    <div className="rounded-lg border border-border bg-background/60 p-3">
      <div className="font-label text-label font-medium text-faint">Scouting</div>
      <button
        type="button"
        onClick={choose}
        className="mt-1 flex w-full items-center justify-between gap-2 text-left hover:text-brand-2 max-lg:min-h-11"
      >
        <TeamTag
          tag={current?.tag ?? teamTag(team.replaceAll('-', ' '))}
          slug={team}
          name={current?.name ?? team}
          current
          className="text-section font-semibold lg:[&_svg]:size-12"
        />
        <ChevronsUpDown className="size-4 shrink-0 text-faint" />
      </button>
      <div className="min-h-5 text-label text-muted-foreground">{current?.sub}</div>
    </div>
  )
}

function Page() {
  return (
    <div className="page-in">
      <Outlet />
    </div>
  )
}

type NavTo =
  | (typeof NAV)[number]['items'][number]['to']
  | (typeof UNSCOUTED)[number]['items'][number]['to']

function NavItem({
  to,
  label,
  team,
  search,
}: {
  to: NavTo
  label: string
  team?: string
  search: PageSearch
}) {
  const activeOptions = { exact: true, includeSearch: false }
  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        asChild
        className="aria-[current=page]:text-muted-foreground aria-[current=page]:hover:text-foreground"
      >
        {to.includes('$team') && team ? (
          <Link
            to={to}
            params={{ team }}
            search={searchFor(pageOf(to), search)}
            activeOptions={activeOptions}
          >
            {label}
          </Link>
        ) : (
          <Link to={to} activeOptions={activeOptions}>
            {label}
          </Link>
        )}
      </SidebarMenuButton>
    </SidebarMenuItem>
  )
}

function Featured({ team, search }: { team: string; search: PageSearch }) {
  return FEATURED.map((t) => (
    <SidebarMenuItem key={t.to}>
      <Link
        to={t.to}
        params={{ team }}
        search={searchFor(pageOf(t.to), search)}
        data-border="full"
        className="lift flex items-center gap-3 rounded-lg border border-border bg-card px-3 py-2.5 shadow-1"
        activeProps={{ className: 'border-brand bg-accent-tint' }}
      >
        <t.icon className="size-4 shrink-0 text-brand" />
        <span className="min-w-0">
          <span className="block font-semibold text-foreground">{t.label}</span>
          <span className="block truncate text-caption text-faint">{t.sub}</span>
        </span>
      </Link>
    </SidebarMenuItem>
  ))
}

function NavLinks() {
  const team = useNavTeam()
  const search = usePageSearch()
  return (
    <SidebarContent aria-label="Main">
      {team && (
        <SidebarGroup>
          <SidebarMenu>
            <Featured team={team} search={search} />
          </SidebarMenu>
        </SidebarGroup>
      )}
      {(team ? NAV : UNSCOUTED).map((g) => (
        <SidebarGroup key={g.group}>
          <SidebarGroupLabel>{g.group}</SidebarGroupLabel>
          <SidebarMenu>
            {g.items.map((t) => (
              <NavItem key={t.to} to={t.to} label={t.label} team={team} search={search} />
            ))}
          </SidebarMenu>
        </SidebarGroup>
      ))}
    </SidebarContent>
  )
}

function PhoneNav() {
  const team = useNavTeam()
  const [open, setOpen] = useState(false)
  const closeOnLink = (e: MouseEvent) => (e.target as Element).closest('a') && setOpen(false)
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button aria-label="Open navigation" variant="ghost" size="icon" className="size-11">
          <Menu className="size-5" />
        </Button>
      </SheetTrigger>
      <SheetContent onClick={closeOnLink}>
        <SheetTitle className="sr-only">Navigation</SheetTitle>
        <Sidebar className="h-full overflow-y-auto px-4 py-5">
          <SidebarHeader className="justify-between">
            <Brand />
            <SheetClose asChild>
              <Button aria-label="Close navigation" variant="ghost" size="icon" className="size-11">
                <X className="size-5" />
              </Button>
            </SheetClose>
          </SidebarHeader>
          {team && <TeamCard team={team} onPicked={() => setOpen(false)} />}
          <NavLinks />
        </Sidebar>
      </SheetContent>
    </Sheet>
  )
}

export function AppShell() {
  const team = useNavTeam()
  const teams = useTeamList().options
  return (
    <TeamDialogProvider teams={teams}>
      <div className="flex min-h-svh">
        <Intro name={APP.name} logo={APP.logo} />
        <Sidebar className="sticky top-0 hidden h-svh w-[252px] shrink-0 overflow-y-auto border-r border-border px-4 py-5 lg:flex print:hidden">
          <SidebarHeader>
            <Brand />
          </SidebarHeader>
          {team && <TeamCard team={team} />}
          <NavLinks />
          <SidebarFooter className="justify-end">
            <ThemeToggle />
          </SidebarFooter>
        </Sidebar>
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-10 border-b border-border bg-card lg:hidden print:hidden">
            <div className="flex items-center justify-between gap-3 py-1.5 pr-4 pl-2">
              <div className="flex items-center gap-1">
                <PhoneNav />
                <Brand />
              </div>
              <ThemeToggle />
            </div>
          </header>
          <main className="mx-auto w-full max-w-[1360px] flex-1 px-6 pt-7 pb-16 lg:px-[30px]">
            <ApiDownBanner />
            <Page />
          </main>
          <footer className="border-t border-border px-6 py-4 text-label lg:px-10 print:hidden">
            <div className="mx-auto max-w-[1300px] space-y-1.5">
              <nav aria-label="Site" className="flex gap-5">
                {FOOTER.map((l) => (
                  <Link
                    key={l.to}
                    to={l.to}
                    className="text-faint hover:text-foreground max-md:inline-flex max-md:min-h-11 max-md:items-center"
                  >
                    {l.label}
                  </Link>
                ))}
              </nav>
              <p className="max-w-[100ch] text-muted-foreground">{riotNotice(APP.name)}</p>
            </div>
          </footer>
        </div>
      </div>
    </TeamDialogProvider>
  )
}
