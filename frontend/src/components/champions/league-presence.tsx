import { useState } from 'react'
import { useFilterValues, usePresence } from '@/api/generated'
import { ok } from '@/lib/query/api'
import { BarList } from '../shared/bars'
import { ChampionIcon } from '../shared/champion-icon'
import { Block } from '../shared/layout'
import { Select } from '@/components/filters/select'
import { usePick } from '@/hooks/use-pick'
import { NONE } from '@/lib/stats/shapes'
import { unitCount } from '@/lib/text/units'

/** The team's leagues from /filters, most games first; only when it has none, the first word of its events' slugs ("lec-spring-2026"), upper case. */
export const leaguesOf = (leagues: { value: string }[], events: { value: string }[] = []) =>
  leagues.length > 0
    ? leagues.map((l) => l.value)
    : [...new Set(events.map((e) => e.value.split('-')[0].toUpperCase()))]

/** What the whole league picks and bans in one league and patch: a context for the team's own numbers. */
export function LeaguePresence({ team }: { team: string }) {
  const { pick, toggle } = usePick()
  const [league, setLeague] = useState<string | null>(null)
  const [patch, setPatch] = useState('')
  const f = ok(useFilterValues(team).data)
  const leagues = leaguesOf(f?.leagues ?? [], f?.events ?? [])
  const chosen = league ?? leagues[0] ?? ''
  const q = usePresence({ league: chosen || undefined, patch: patch || undefined })
  const p = ok(q.data)
  const rows = [...(p?.champions ?? [])]
    .sort(
      (a, b) => b.picked + b.banned - (a.picked + a.banned) || a.champion.localeCompare(b.champion),
    )
    .slice(0, 6)
  const games = (n: number) => ({ count: n, total: p?.games ?? 0 })
  return (
    <Block
      mark="crown"
      title="What does the league pick and ban?"
      lead="The six champions seen most, picked or banned."
      sub="Every game of the league and patch chosen here, not only their own."
    >
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Select
          label="League"
          value={chosen}
          options={leagues.map((l) => ({ value: l, label: l }))}
          onChange={setLeague}
        />
        <Select
          label="Patch"
          value={patch}
          options={(f?.patches ?? []).map((v) => ({ value: v.value, label: v.value }))}
          onChange={setPatch}
        />
      </div>
      {!p || p.games === 0 ? (
        <p className="text-muted-foreground">{q.isPending ? 'Loading' : NONE}</p>
      ) : (
        <BarList
          hl={pick}
          onPick={toggle}
          unit="games"
          items={rows.map((c) => ({
            key: c.champion,
            label: c.champion,
            icon: <ChampionIcon name={c.champion} size={32} />,
            share: games(c.picked),
            hint: `Banned in ${c.banned} of ${unitCount(p.games)}`,
            note: (
              <span className="text-caption text-muted-foreground">
                banned {c.banned}/{p.games}
              </span>
            ),
          }))}
        />
      )}
    </Block>
  )
}
