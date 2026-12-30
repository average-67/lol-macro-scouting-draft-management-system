import { useLinks } from '@/hooks/use-links'
import { useFilterValues, usePresence } from '@/api/generated'
import { ok } from '@/lib/query/api'
import { BarList } from '../shared/bars'
import { Share } from '../shared/share'
import { ChampionIcon } from '../shared/champion-icon'
import { Block, Note } from '../shared/layout'
import { Select } from '@/components/filters/select'
import { Skeleton } from '@/components/ui/skeleton'
import { usePick } from '@/hooks/use-pick'
import { NONE } from '@/lib/stats/shapes'
import { shareRow } from '@/lib/stats/tip-cards'

const EVERY = 'all'

/** The team's leagues from /filters, most games first; only when it has none, the first word of its events' slugs ("lec-spring-2026"), upper case. */
export const leaguesOf = (leagues: { value: string }[], events: { value: string }[] = []) =>
  leagues.length > 0
    ? leagues.map((l) => l.value)
    : [...new Set(events.map((e) => e.value.split('-')[0].toUpperCase()))]

/** What the whole league picks and bans in one league and patch: a context for the team's own numbers. */
export function LeaguePresence({ team }: { team: string }) {
  const links = useLinks()
  const { pick: league, setPick: setLeague } = usePick('league')
  const { pick: patch = '', setPick: setPatch } = usePick('patch')
  const f = ok(useFilterValues(team).data)
  const leagues = leaguesOf(f?.leagues ?? [], f?.events ?? [])
  const chosen = league === EVERY ? '' : (league ?? '')
  const q = usePresence({
    league: chosen || undefined,
    patch: patch || undefined,
  })
  const p = ok(q.data)
  const rows = [...(p?.champions ?? [])]
    .sort(
      (a, b) => b.picked + b.banned - (a.picked + a.banned) || a.champion.localeCompare(b.champion),
    )
    .slice(0, 6)
    .sort((a, b) => b.picked - a.picked)
  const games = (n: number) => ({ count: n, total: p?.games ?? 0 })
  return (
    <Block
      mark="crown"
      title="What does the league pick and ban?"
      lead="The six champions seen most, picked or banned."
      sub="Every game of the league and patch chosen here, not only their own."
      controls={
        <>
          <Select
            label="League"
            value={chosen}
            options={leagues.map((l) => ({ value: l, label: l }))}
            onChange={setLeague}
          />
          <Select
            label="Patch"
            value={patch}
            options={(f?.patches ?? []).map((v) => ({
              value: v.value,
              label: v.value,
            }))}
            onChange={setPatch}
          />
        </>
      }
    >
      {q.isPending ? (
        <Skeleton role="status" aria-label="Loading" className="h-60" />
      ) : !p || p.games === 0 ? (
        <Note>{NONE}</Note>
      ) : (
        <div className="[--label:13rem]">
          <BarList
            unit="games"
            label="Picked in the league"
            items={rows.map((c) => ({
              key: c.champion,
              label: c.champion,
              name: `${c.champion}, picked`,
              rows: [shareRow('Banned', games(c.banned))],
              link: links.champion(c.champion),
              icon: <ChampionIcon name={c.champion} size={24} />,
              share: games(c.picked),
              note: (
                <>
                  Banned: <Share share={games(c.banned)} unit="games" percent compact />
                </>
              ),
            }))}
          />
        </div>
      )}
    </Block>
  )
}
