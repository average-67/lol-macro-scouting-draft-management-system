import { useLocation, useNavigate } from '@tanstack/react-router'
import { X } from 'lucide-react'
import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from 'react'
import { usePageSearch, useRouteTeam } from '@/hooks/use-teams'
import { pageOf, pickTarget } from '@/lib/nav/nav'
import { getSavedTeam } from '@/lib/teams/saved-team'
import type { TeamOption } from '@/lib/teams/team-option'
import { Button } from '@/components/ui/button'
import { Sheet, SheetClose, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { TeamList } from './team-list'

export const YOURS = 'Which team are you?'

export type TeamAsk = {
  title: string
  hint?: string
  current?: string
  exclude?: string
  off?: (slug: string) => string | undefined
  onPick: (slug: string) => void
}

const Teams = createContext<{ teams: TeamOption[]; ask: (a: TeamAsk) => void }>({
  teams: [],
  ask: () => {},
})

export function leagueFirst(teams: TeamOption[], scouted?: string) {
  const group = teams.find((t) => t.slug === scouted)?.group
  return teams
    .filter((t) => t.slug !== scouted)
    .sort((a, b) => Number(b.group === group) - Number(a.group === group))
}

export const useTeamDialog = () => useContext(Teams)

export function TeamDialogProvider({
  teams,
  children,
}: {
  teams: TeamOption[]
  children: ReactNode
}) {
  const [asked, setAsked] = useState<TeamAsk>()
  const [open, setOpen] = useState(false)
  const ask = useCallback((a: TeamAsk) => {
    setAsked(a)
    setOpen(true)
  }, [])
  const value = useMemo(() => ({ teams, ask }), [teams, ask])
  const shown = asked
    ? leagueFirst(teams, asked.exclude).map((t) => ({ ...t, off: asked.off?.(t.slug) }))
    : []
  return (
    <Teams.Provider value={value}>
      {children}
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          onOpenAutoFocus={(e) => {
            e.preventDefault()
            if (e.currentTarget instanceof HTMLElement)
              e.currentTarget.querySelector<HTMLElement>('input')?.focus()
          }}
          className="inset-x-0 top-[8svh] bottom-auto mx-auto max-h-[calc(92svh-1rem)] w-[min(960px,94vw)] overflow-y-auto overscroll-contain rounded-xl border border-border bg-popover text-foreground shadow-3 lg:left-[252px] lg:w-[min(960px,calc(100vw-252px-3rem))]"
        >
          <div className="flex items-center justify-between gap-4 border-b border-border px-5 py-4">
            <div className="min-w-0">
              <SheetTitle className="text-section font-semibold">{asked?.title ?? ''}</SheetTitle>
              {asked?.hint && <p className="text-label text-muted-foreground">{asked.hint}</p>}
            </div>
            <SheetClose asChild>
              <Button aria-label="Close" variant="ghost" size="icon" className="max-lg:size-11">
                <X className="size-4" />
              </Button>
            </SheetClose>
          </div>
          <div className="p-5">
            <TeamList
              framed
              teams={shown}
              current={asked?.current}
              onPick={(slug) => {
                setOpen(false)
                asked?.onPick(slug)
              }}
            />
          </div>
        </SheetContent>
      </Sheet>
    </Teams.Provider>
  )
}

export function useChooseTeam(then?: () => void) {
  const scouted = useRouteTeam() ?? getSavedTeam() ?? undefined
  const search = usePageSearch()
  const page = useLocation({ select: (l) => pageOf(l.pathname) })
  const navigate = useNavigate()
  const { ask } = useTeamDialog()
  return () =>
    ask({
      title: 'Who are you preparing for?',
      hint: 'Every page then scouts this team.',
      current: scouted,
      onPick: (team) => {
        then?.()
        navigate(pickTarget(team, page, search))
      },
    })
}
