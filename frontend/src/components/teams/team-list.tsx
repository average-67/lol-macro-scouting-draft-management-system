import { Search } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { type Field, FilterPanel } from '@/components/filters/filter-panel'
import { Flag } from '@/components/shared/player-flag'
import { countryName, HIDDEN_COUNTRIES } from '@/lib/game/flags'
import { TeamBadge } from './team-badge'
import { cloud9First, type TeamOption } from '@/lib/teams/team-option'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'

const STEP = 16

const teamCount = (n: number) => `${n} ${n === 1 ? 'team' : 'teams'}`

const counted = (values: string[]) =>
  [...values.reduce((m, v) => m.set(v, (m.get(v) ?? 0) + 1), new Map<string, number>())].sort(
    (a, b) => b[1] - a[1],
  )

const shownCountry = (t: TeamOption) =>
  t.country && !HIDDEN_COUNTRIES.includes(t.country) ? t.country : undefined

function useTeamFilters(teams: TeamOption[]) {
  const [regions, setRegions] = useState<string[]>([])
  const [countries, setCountries] = useState<string[]>([])
  const regionOf = (t: TeamOption) => t.region ?? 'Other'
  const region: Field = {
    key: 'region',
    pin: true,
    label: 'Region',
    any: 'All regions',
    multi: true,
    values: regions,
    choices: counted(teams.map(regionOf)).map(([value, n]) => ({
      value,
      label: value,
      note: teamCount(n),
    })),
    onChange: setRegions,
  }
  const inRegion = teams.filter((t) => regions.length === 0 || regions.includes(regionOf(t)))
  const perCountry = counted(inRegion.flatMap((t) => shownCountry(t) ?? []))
  const listed = countries.filter((c) => perCountry.some(([v]) => v === c))
  if (listed.length !== countries.length) setCountries(listed)
  const country: Field = {
    key: 'country',
    pin: true,
    label: 'Country',
    any: 'All countries',
    multi: true,
    values: listed,
    choices: perCountry.map(([value, n]) => ({
      value,
      label: countryName(value),
      note: teamCount(n),
      icon: <Flag code={value} />,
    })),
    onChange: setCountries,
  }
  return {
    fields: [region, country],
    kept: inRegion.filter((t) => listed.length === 0 || listed.includes(shownCountry(t) ?? '')),
  }
}

export function TeamList({
  teams,
  current,
  onPick,
  inline,
}: {
  teams: TeamOption[]
  current?: string
  onPick: (slug: string) => void
  inline?: boolean
}) {
  const ordered = useMemo(
    () =>
      cloud9First([
        ...teams.filter((t) => t.slug === current),
        ...teams.filter((t) => t.slug !== current && !t.off),
        ...teams.filter((t) => t.slug !== current && t.off),
      ]),
    [teams, current],
  )
  const { fields, kept } = useTeamFilters(ordered)
  const [query, setQuery] = useState('')
  const [shown, setShown] = useState(STEP)
  const input = useRef<HTMLInputElement>(null)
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
      <FilterPanel
        inline={inline}
        windows={[]}
        window=""
        onWindow={() => {}}
        fields={fields}
        total={kept.length}
        unit="teams"
        onClear={() => fields.forEach((f) => f.onChange([]))}
      />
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
          'mt-4 grid [--reveal-fade:300ms] [--reveal-rise:350ms] [--reveal-step:35ms] grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-4',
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
                  'dark-panel lift flex h-full w-full min-w-0 items-center gap-4 p-4 text-left motion-safe:hover:-translate-y-1 sm:px-6 sm:py-5',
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
            variant="secondary"
            className="min-h-11 min-w-[200px] px-6 py-2.5 font-medium hover:bg-accent disabled:opacity-40"
          >
            Load more ({left})
          </Button>
        </div>
      )}
    </>
  )
}
