import { useMatch, useNavigate } from '@tanstack/react-router'
import { useEffect, useEffectEvent, useState } from 'react'
import { keep, keptHere } from '@/lib/app/kept/kept'
import { rememberMyTeam, useMyTeam } from '@/lib/nav/carry'
import type { OffReason } from '@/hooks/address/page-scope'
import { type Go, staysInTab } from '@/lib/nav/go'
import type { TeamOption } from '@/lib/teams/team-option'
import { NextOpponent } from '@/components/start/next-opponent'
import { TeamList } from './team-list'
import { usePageSearch, useRouteTeam, useTeamList } from '@/hooks/data/use-teams'

type NeedOpponentProps = { off?: OffReason; verified?: boolean }

const LIST = 'opponent list'

export function NeedOpponent({ off, verified = true }: NeedOpponentProps) {
  const team = useRouteTeam() ?? ''
  const search = usePageSearch()
  const from = useMatch({ strict: false }).fullPath
  const navigate = useNavigate({ from })
  const teams = useTeamList().options
  const mine = useMyTeam()
  const [cameBack] = useState(() => !!keptHere(LIST))
  useEffect(() => keep(LIST, true), [])
  const remembered =
    verified && !cameBack
      ? teams.find((t) => t.slug === mine && t.slug !== team && !off?.(t.slug))?.slug
      : undefined
  const fill = useEffectEvent((vs: string) =>
    navigate({ to: '.', search: { ...search, vs }, replace: true }),
  )
  useEffect(() => {
    if (remembered) fill(remembered)
  }, [remembered])
  const linkOf = (vs: string): Go => ({
    from,
    to: '.',
    search: { ...search, vs },
    onClick: (e) => {
      if (!staysInTab(e)) return
      rememberMyTeam(vs)
      const main = document.querySelector<HTMLElement>('main')
      if (main) {
        main.tabIndex = -1
        main.focus({ preventScroll: true })
      }
    },
  })
  const scouted = teams.find((t) => t.slug === team)
  const rank = (t: TeamOption) => 2 * Number(!t.off) + Number(t.group === scouted?.group)
  const shown = teams
    .filter((t) => t.slug !== team)
    .map((t) => ({ ...t, off: off?.(t.slug) }))
    .sort((a, b) => rank(b) - rank(a))
  return (
    <>
      <div className="mt-(--g)">
        <NextOpponent team={team} linkOf={linkOf} off={off} />
      </div>
      <section aria-label="Choose the other team" className="mt-(--g)">
        <TeamList teams={shown} linkOf={linkOf} />
      </section>
    </>
  )
}
