import type { ErrorComponentProps } from '@tanstack/react-router'
import { Link, useLocation } from '@tanstack/react-router'
import { type ReactNode, useState } from 'react'
import { FALLBACK_TEAM, teamFromPath } from '@/lib/nav/nav'
import { getSavedTeam } from '@/lib/teams/saved-team'
import { useRouteTeam } from '@/hooks/use-teams'

export const button =
  'inline-flex min-h-11 items-center rounded-md border border-border bg-card px-3 py-1.5 text-label font-medium hover:border-brand focus-visible:outline-2 focus-visible:outline-ring'
export const primary =
  'inline-flex min-h-11 items-center rounded-md bg-primary px-3 py-1.5 text-label font-medium text-primary-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-ring'

export function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mx-auto mt-16 max-w-xl rounded-lg border border-border bg-card shadow-1 p-6">
      <h1 className="text-page leading-tight font-semibold tracking-[-0.02em]">{title}</h1>
      {children}
    </div>
  )
}

export function StartLink({ className, children }: { className: string; children: ReactNode }) {
  const team = useRouteTeam()
  return team ? (
    <Link to="/teams/$team" params={{ team }} className={className}>
      {children}
    </Link>
  ) : (
    <Link to="/" className={className}>
      {children}
    </Link>
  )
}

export function NotFound({ tools }: { tools: readonly { to: string; label: string }[] }) {
  const inPath = useLocation({ select: (l) => teamFromPath(l.pathname) })
  const team = useRouteTeam() ?? inPath ?? getSavedTeam() ?? FALLBACK_TEAM
  return (
    <Panel title="Page not found">
      <p className="mt-2 text-muted-foreground">
        There is no page at this address. Go to Start or open one of the tools.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link to="/" className={primary}>
          Start
        </Link>
        {tools.map((t) => (
          <Link key={t.to} to={t.to} params={{ team }} className={button}>
            {t.label}
          </Link>
        ))}
      </div>
    </Panel>
  )
}

export function TeamNotFound() {
  return (
    <Panel title="Team not found">
      <p className="mt-2 text-muted-foreground">
        That team isn't in the data. Choose another team.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link to="/teams" className={primary}>
          Choose team
        </Link>
      </div>
    </Panel>
  )
}

export function RouteError({ error, reset }: ErrorComponentProps) {
  const [copied, setCopied] = useState(false)
  const details = `${error instanceof Error ? `${error.name}: ${error.message}\n${error.stack ?? ''}` : String(error)}\n${location.pathname}${location.search}`
  return (
    <Panel title="Something went wrong on this page">
      <p className="mt-2 text-muted-foreground">
        The rest of the app still works. Try again, or go back to Start.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className={primary} onClick={reset}>
          Try again
        </button>
        <button
          type="button"
          className={button}
          onClick={() => navigator.clipboard.writeText(details).then(() => setCopied(true))}
        >
          {copied ? 'Copied' : 'Copy details'}
        </button>
        <StartLink className={button}>Go to Start</StartLink>
      </div>
    </Panel>
  )
}
