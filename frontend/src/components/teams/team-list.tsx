import { Search } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { Control, type Field } from '@/components/filters/filter-panel'
import { useStagger } from '@/hooks/use-stagger'
import { TeamBadge } from './team-badge'
import type { TeamOption } from '@/lib/teams/team-option'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'

const STEP = 16

const counted = (values: string[]) =>
  [...values.reduce((m, v) => m.set(v, (m.get(v) ?? 0) + 1), new Map<string, number>())].sort(
    (a, b) => b[1] - a[1],
  )

function useLeagueFilter(teams: TeamOption[]) {
  const [regions, setRegions] = useState<string[]>([])
  const [leagues, setLeagues] = useState<string[]>([])
  const regionOf = (t: TeamOption) => t.region ?? 'Other'
  const region: Field = {
    key: 'region',
    label: 'Region',
    any: 'All regions',
    multi: true,
    values: regions,
    choices: counted(teams.map(regionOf)).map(([value, n]) => ({
      value,
      label: value,
      note: `${n} teams`,
    })),
    onChange: (v) => {
      setRegions(v)
      setLeagues((picked) =>
        picked.filter(
          (l) => v.length === 0 || teams.some((t) => t.group === l && v.includes(regionOf(t))),
        ),
      )
    },
  }
  const inRegion = teams.filter((t) => regions.length === 0 || regions.includes(regionOf(t)))
  const league: Field = {
    key: 'league',
    label: 'League',
    any: 'All leagues',
    multi: true,
    values: leagues,
    choices: counted(inRegion.map((t) => t.group)).map(([value, n]) => ({
      value,
      label: value,
      note: `${n} teams`,
    })),
    onChange: setLeagues,
  }
  return {
    fields: [region, league],
    kept: inRegion.filter((t) => leagues.length === 0 || leagues.includes(t.group)),
  }
}

export function TeamList({
  teams,
  current,
  onPick,
  framed,
}: {
  teams: TeamOption[]
  current?: string
  onPick: (slug: string) => void
  framed?: boolean
}) {
  const ordered = useMemo(
    () => [
      ...teams.filter((t) => t.slug === current),
      ...teams.filter((t) => t.slug !== current && !t.off),
      ...teams.filter((t) => t.slug !== current && t.off),
    ],
    [teams, current],
  )
  const { fields, kept } = useLeagueFilter(ordered)
  const [query, setQuery] = useState('')
  const [shown, setShown] = useState(STEP)
  const input = useRef<HTMLInputElement>(null)
  const stagger = useStagger<HTMLDivElement>()
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (
        e.key.length !== 1 ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        t.isContentEditable ||
        /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)
      )
        return
      input.current?.focus()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])
  const needle = query.trim().toLowerCase()
  const matches = kept.filter((t) =>
    `${t.name} ${t.tag} ${t.sub} ${t.tags?.join(' ') ?? ''}`.toLowerCase().includes(needle),
  )
  const left = matches.length - shown
  return (
    <>
      <div
        ref={stagger}
        role="group"
        aria-label="Filters"
        className="flex flex-wrap gap-x-6 gap-y-3"
      >
        {fields.map((f) => (
          <Control key={f.key} f={f} />
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <label className="flex min-h-11 min-w-0 flex-1 basis-72 items-center gap-2 rounded-md border border-input bg-background px-3 py-2.5 focus-within:outline-2 focus-within:outline-ring sm:max-w-[480px]">
          <Search aria-hidden className="size-4 shrink-0 text-faint" />
          <input
            ref={input}
            value={query}
            onChange={(e) => (setQuery(e.target.value), setShown(STEP))}
            placeholder="Search teams"
            aria-label="Search teams"
            className="w-full min-w-0 bg-transparent outline-none"
          />
        </label>
      </div>
      <ul
        className={cn(
          'mt-4 grid [--reveal-fade:300ms] [--reveal-rise:350ms] [--reveal-step:35ms] grid-cols-1 gap-3 min-[480px]:grid-cols-2',
          framed ? 'lg:grid-cols-3' : 'lg:grid-cols-4',
        )}
      >
        {matches.slice(0, shown).map((t) => {
          const on = t.slug === current
          return (
            <li key={t.slug}>
              <Card
                asChild
                data-border="full"
                className={cn(
                  'lift flex h-full w-full min-w-0 items-center gap-4 p-4 text-left motion-safe:hover:-translate-y-1 sm:px-6 sm:py-5',
                  on ? 'border-brand bg-card ring-1 ring-brand' : 'border-border bg-card',
                  t.off && 'cursor-not-allowed opacity-45',
                )}
              >
                <button
                  type="button"
                  aria-pressed={on}
                  aria-disabled={!!t.off}
                  title={t.off}
                  onClick={() => !t.off && onPick(t.slug)}
                >
                  <TeamBadge slug={t.slug} tag={t.tag} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold break-words">{t.name}</span>
                    {on && <span className="block text-caption text-brand-2">Scouting now</span>}
                    <span className="block text-label text-muted-foreground">{t.sub}</span>
                    {t.off && <span className="block text-caption text-faint">{t.off}</span>}
                    {!t.off &&
                      t.tags?.map((x) => (
                        <span key={x} className="block text-label text-faint">
                          {x}
                        </span>
                      ))}
                  </span>
                </button>
              </Card>
            </li>
          )
        })}
      </ul>
      {matches.length === 0 && teams.length > 0 && (
        <p className="mt-4 text-muted-foreground">No team matches “{query}”.</p>
      )}
      {left > 0 && (
        <div className="mt-5 flex justify-center">
          <Button
            onClick={() => setShown(shown + STEP)}
            variant={framed ? 'ghost' : 'secondary'}
            className={cn(
              'min-h-11 min-w-[200px] px-6 py-2.5 font-medium hover:bg-accent',
              framed && 'border border-border disabled:opacity-40',
            )}
          >
            Load more ({left})
          </Button>
        </div>
      )}
    </>
  )
}
