import { useMatch } from '@tanstack/react-router'
import { type ReactNode, useEffect, useState } from 'react'
import type { Answer } from '@/hooks/page-scope'
import { ErrorNotice } from '@/components/errors/error-notice'
import { type FilterKey, PageFilters } from '@/components/filters/page-filters'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { WindowLabel } from '@/components/shared/window-label'
import { useScope } from '@/hooks/page-scope'
import { useScouting } from '@/hooks/use-teams'
import { TABS } from '@/lib/nav/nav'
import { windowKey } from '@/lib/nav/window'
import { errorOf } from '@/lib/query/api'
import { Heading } from './heading'
import { lastHeading, lastTeam, rememberTeam } from './heading-state'
import { Horizon } from './horizon'
import { TeamKpis } from './team-kpis'

type HeadProps = {
  title?: string
  sub?: ReactNode
  answer?: Answer | null
  games?: number
  plain?: boolean
  fixed?: boolean
  filters?: FilterKey[]
  quick?: boolean
  defaultWindow?: string
  children?: ReactNode
}

function ScopeLines({ answer, games, fixed }: Pick<HeadProps, 'answer' | 'games' | 'fixed'>) {
  const { line, note, window, games: count, part } = useScope(answer, games, fixed)
  return (
    <>
      <div className="head-sub mt-2.5 max-w-[65ch] text-muted-foreground">
        {count === undefined ? line : <WindowLabel window={window} games={count} part={part} />}
      </div>
      {note && <p className="head-sub mt-0.5 text-label text-faint">{note}</p>}
    </>
  )
}

function TeamLine({ name, league, fresh }: { name: string; league?: string; fresh: boolean }) {
  return (
    <p
      className={`${fresh ? 'head-sub ' : ''}mb-2.5 font-label text-[13px] font-medium text-muted-foreground [--hd:120ms]`}
    >
      <span className="text-brand">{'{'}</span> {name}
      {league && `, ${league}`} <span className="text-brand">{'}'}</span>
    </p>
  )
}

export function PageHead({
  title,
  sub,
  answer,
  games,
  plain,
  fixed,
  filters,
  quick,
  defaultWindow,
  children,
}: HeadProps) {
  const { slug, team, search } = useScouting()
  const path: string = useMatch({ strict: false }).fullPath
  const text = title ?? TABS.find((t) => t.to === path.replace(/(.)\/$/, '$1'))?.label
  const [shownBefore] = useState(() => lastHeading() !== undefined)
  const [sameTeam] = useState(() => !!slug && lastTeam() === slug)
  useEffect(() => rememberTeam(slug), [slug])
  const scouted = plain ? undefined : slug
  return (
    <>
      <Card
        data-head
        className={`${shownBefore ? 'in ' : ''}dark-panel relative min-h-[237px] overflow-hidden px-4 pt-5 pb-12 md:px-8 md:pt-[30px] lg:min-h-[236px] lg:pb-18`}
      >
        <Horizon />
        <div className="relative">
          {scouted && (
            <TeamLine
              name={team?.name ?? scouted}
              league={team?.region ?? undefined}
              fresh={!sameTeam}
            />
          )}
          <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-5">
            <h1 className="min-w-0 flex-[1_1_22rem] text-[35px] leading-[0.95] font-bold break-words lg:text-[56px]">
              <Heading key={text} text={text} />
            </h1>
            {scouted && answer && (
              <TeamKpis
                team={scouted}
                window={windowKey(answer.window)}
                side={search.side}
                game={search.game}
                still={sameTeam}
              />
            )}
          </div>
          {!plain && <ScopeLines answer={answer} games={games} fixed={fixed} />}
          {sub && <p className="head-sub mt-2.5 max-w-[65ch] text-muted-foreground">{sub}</p>}
        </div>
        {children && (
          <div className="head-sub no-print relative mt-5 flex flex-wrap items-center gap-2 [--hd:760ms]">
            {children}
          </div>
        )}
      </Card>
      {filters && !fixed && (
        <PageFilters keys={filters} answer={answer} defaultWindow={defaultWindow} quick={quick} />
      )}
    </>
  )
}

export function Status({
  pending,
  res,
}: {
  pending: boolean
  res?: { status: number; data: unknown }
}) {
  if (pending)
    return <Skeleton role="status" className="late-in mt-4 h-[520px]" aria-label="Loading" />
  if (res && res.status !== 200) {
    const e = errorOf(res)
    return <ErrorNotice code={e?.code} params={e?.params} />
  }
  return null
}
