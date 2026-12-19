import { useMatches } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import type { ScopeOut } from '@/api/generated'
import { useScouting } from '@/hooks/use-teams'
import { TABS } from '@/lib/nav/nav'
import { windowLabel } from '@/lib/nav/window'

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
  const { slug, search, f, team, window } = useScouting()
  const route = useMatches({ select: (m) => m.at(-1)?.fullPath.replace(/\/$/, '') })
  const tab = TABS.find((t) => t.to === route)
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
              title ? undefined : (team?.name ?? slug),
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

export { Status } from '../page-head/page-head'
