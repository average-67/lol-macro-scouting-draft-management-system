import { useState } from 'react'
import { useFilters, usePresence } from '@/api/generated'
import { ok } from '@/lib/query/api'
import { RankedList } from '../viz/ranked-list'
import { ChampionIcon } from '../shared/champion-icon'
import { Block } from '../shared/layout'
import { usePick } from '@/hooks/use-pick'
import { NONE } from '@/lib/stats/count'
import { gamesLabel } from '@/lib/text/format'

const SELECT = 'rounded-md border border-border bg-background px-2 py-1 text-label'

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
  const f = ok(useFilters(team).data)
  const leagues = leaguesOf(f?.leagues ?? [], f?.events ?? [])
  const chosen = league ?? leagues[0] ?? ''
  const q = usePresence({ league: chosen || undefined, patch: patch || undefined })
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
            <select className={SELECT} value={chosen} onChange={(e) => setLeague(e.target.value)}>
              <option value="">All leagues</option>
              {leagues.map((l) => (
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
            hl={pick}
            onPick={toggle}
            items={rows.map((c) => ({
              key: c.champion,
              label: c.champion,
              icon: <ChampionIcon name={c.champion} size={24} />,
              share: games(c.picked),
              tags: [`banned in ${c.banned} of ${gamesLabel(p.games)}`],
            }))}
          />
          <p className="mt-3 text-label text-faint">
            Ten most present, out of {p.games} league {p.games === 1 ? 'game' : 'games'}.
          </p>
        </>
      )}
    </Block>
  )
}
