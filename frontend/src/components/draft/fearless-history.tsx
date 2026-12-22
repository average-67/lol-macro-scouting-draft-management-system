import { useDraftHabits } from '@/api/generated'
import { Card } from '@/components/ui/card'
import { Section } from '@/components/shared/section'
import { SmallMultiples } from '@/components/viz/small-multiples'
import { RankedList } from '@/components/viz/ranked-list'
import { xOfN } from '@/lib/stats/count'
import { fearlessSentence, FearlessStrip } from './draft-calls'

const KIND = { pick: 'picked', ban: 'banned', first_pick: 'first pick' } as const

export function FearlessHistory({
  team,
  name,
  window,
}: {
  team: string
  name: string
  window?: string
}) {
  const q = useDraftHabits(team, { window })
  const h = q.data?.status === 200 ? q.data.data : undefined
  const rows = h?.fearless?.champions ?? []
  const games = h?.by_game_number ?? []
  const repeats = (h?.repeats ?? []).slice(0, 6)
  return (
    <>
      {games.length > 0 && (
        <Section
          title={`${name} by game of the series`}
          sub="Most picked and banned in game 1 to 5 of their past series; later games have fewer series behind them"
        >
          <SmallMultiples
            label="Game of the series"
            panels={games.flatMap((g) => [
              {
                key: `${g.game_number}p`,
                title: `Game ${g.game_number} picks (${g.games} ${g.games === 1 ? 'game' : 'games'})`,
                items: g.top_picks.map((c) => ({
                  key: c.champion,
                  label: c.champion,
                  share: c.rate,
                })),
              },
              {
                key: `${g.game_number}b`,
                title: `Game ${g.game_number} bans`,
                items: g.top_bans.map((c) => ({
                  key: c.champion,
                  label: c.champion,
                  share: c.rate,
                })),
              },
            ])}
          />
          <ul className="mt-3 space-y-1 text-label text-muted-foreground">
            {games.map((g) => (
              <li key={g.game_number}>
                Game {g.game_number}: new picks, {xOfN(g.new_picks, 'picks')}
              </li>
            ))}
          </ul>
        </Section>
      )}
      {repeats.length > 0 && (
        <Section title={`What ${name} took again and again`} sub="A record of their games">
          <RankedList
            label="Repeats"
            items={repeats.map((r) => ({
              key: `${r.kind}${r.champion}`,
              label: `${r.champion}, ${KIND[r.kind]}`,
              share: r.rate,
              league: r.league,
            }))}
          />
        </Section>
      )}
      {rows.length > 0 && (
        <Section
          title="How does their draft shift in Fearless game 1 to 5?"
          sub={`${name}'s past series: picked or banned in that game of a series, out of their games where it was still open`}
        >
          <Card className="p-(--g)">
            <p className="mb-3 text-muted-foreground">{fearlessSentence(rows)}</p>
            <FearlessStrip rows={rows.slice(0, 5)} />
          </Card>
        </Section>
      )}
    </>
  )
}
