import { useState } from 'react'
import { useFilters, usePresence } from '@/api/generated'
import { ok } from '@/lib/query/api'
import { RankedList } from '../viz/ranked-list'
import { Block } from '../shared/layout'
import { NONE } from '@/lib/stats/count'

const SELECT = 'rounded-md border border-border bg-background px-2 py-1 text-label'

/** A league is the first word of its events' slugs ("lec-spring-2026"); the presence route takes it upper case. */
export const leaguesOf = (events: { value: string }[]) => [
  ...new Set(events.map((e) => e.value.split('-')[0].toUpperCase())),
]

/** What the whole league picks and bans in one league and patch: a context for the team's own numbers. */
export function LeaguePresence({ team }: { team: string }) {
  const [league, setLeague] = useState('')
  const [patch, setPatch] = useState('')
  const f = ok(useFilters(team).data)
  const q = usePresence({ league: league || undefined, patch: patch || undefined })
  const p = ok(q.data)
  const rows = [...(p?.champions ?? [])]
    .sort(
      (a, b) => b.picked + b.banned - (a.picked + a.banned) || a.champion.localeCompare(b.champion),
    )
    .slice(0, 10)
  const games = (n: number) => ({ count: n, total: p?.games ?? 0 })
  return (
    <Block
      attn="league-presence"
      title="What the league picks and bans"
      sub={
        <span className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5">
            League
            <select className={SELECT} value={league} onChange={(e) => setLeague(e.target.value)}>
              <option value="">All leagues</option>
              {leaguesOf(f?.events ?? []).map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-1.5">
            Patch
            <select className={SELECT} value={patch} onChange={(e) => setPatch(e.target.value)}>
              <option value="">All patches</option>
              {(f?.patches ?? []).map((v) => (
                <option key={v.value}>{v.value}</option>
              ))}
            </select>
          </label>
        </span>
      }
    >
      {!p || p.games === 0 ? (
        <p className="text-muted-foreground">{q.isPending ? 'Loading' : NONE}</p>
      ) : (
        <>
          <RankedList
            label="Picked in the league"
            items={rows.map((c) => ({
              key: c.champion,
              label: c.champion,
              share: games(c.picked),
              tags: [`banned in ${c.banned} of ${p.games} games`],
            }))}
          />
          <p className="mt-3 text-label text-faint">
            Ten most present, out of {p.games} league games.
          </p>
        </>
      )}
    </Block>
  )
}
