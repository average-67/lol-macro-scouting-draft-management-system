import type { Board, Ledger, Role } from '@/api/generated'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { Card } from '@/components/ui/card'
import { Share } from '@/components/shared/share'
import { Section } from '@/components/shared/section'
import { TableWrap } from '@/components/shared/viz'
import { SmallMultiples } from '@/components/viz/small-multiples'
import { xOfN } from '@/lib/stats/count'
import { optionItems, ROLES, seriesLine } from '@/lib/draft/series'

export function SeriesCard({ b, name }: { b: Board; name: (s: string) => string }) {
  const { state: s } = b
  const slugs = Object.keys(b.lineups)
  return (
    <Card className="p-(--g)">
      <h3 className="text-base font-bold">What is locked in the series?</h3>
      <p className="mt-0.5 mb-3.5 text-label text-faint">
        Fearless: champions picked in a finished game are gone for both teams for the rest of the
        series
      </p>
      <p className="mb-3 text-muted-foreground">
        {slugs.map((t) => `${name(t)} ${s.wins[t] ?? 0}`).join(' – ')}
      </p>
      <p className="mb-1 text-label text-muted-foreground">Locked</p>
      <div className="mb-4 flex flex-wrap gap-1">
        {s.locked.length === 0 && <span className="text-label text-faint">None yet</span>}
        {s.locked.map((c) => (
          <ChampionIcon key={c} name={c} size={32} quiet />
        ))}
      </div>
      {(b.lanes?.length ?? 0) > 0 && (
        <>
          <p className="mb-1 text-label text-muted-foreground">
            Lanes picked so far: expected gold at 15:00 for the first team in the series
          </p>
          <TableWrap>
            <table className="mb-4 w-full border-collapse">
              <tbody>
                {b.lanes?.map((ln) => (
                  <tr key={ln.role} className="h-9 border-b border-border">
                    <td className="w-24">{ROLES[ln.role]}</td>
                    <td>
                      {Object.values(ln.champions).join(' against ')}
                      {ln.rank === 1 && (
                        <span className="ml-2 text-label text-muted-foreground">
                          biggest lane edge
                        </span>
                      )}
                    </td>
                    <td className="text-right font-medium text-gold">
                      {ln.edge_gold > 0 ? '+' : ''}
                      {ln.edge_gold}
                    </td>
                    <td className="text-right">
                      <Share share={ln.met} unit="games" percent />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        </>
      )}
      <div className="grid gap-8 sm:grid-cols-2">
        {slugs.map((t) => (
          <div key={t}>
            <p className="mb-1 text-label text-muted-foreground">{name(t)} lineup</p>
            <table className="w-full border-collapse">
              <tbody>
                {(Object.entries(b.lineups[t]) as [Role, string][]).map(([role, player]) => (
                  <tr key={role} className="h-9 border-b border-border">
                    <td className="w-24 text-muted-foreground">{ROLES[role]}</td>
                    <td>{player}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>
    </Card>
  )
}

const GOALS = { herald: 'Herald', grubs: 'Grubs', dragon: 'Dragon' } as const

/** Series state, then side and first pick for each game played, from the ledger. */
export function SeriesStart({ l, name }: { l: Ledger; name: (s: string) => string }) {
  return (
    <Section title="Series so far" sub={seriesLine(l.state, name)}>
      {l.side_by_game.length > 0 && (
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-border text-left text-label text-muted-foreground">
              <th className="py-1.5 font-medium">Game</th>
              <th className="py-1.5 font-medium">Blue side</th>
              <th className="py-1.5 font-medium">First pick</th>
              <th className="py-1.5 font-medium">First Selection</th>
            </tr>
          </thead>
          <tbody>
            {l.side_by_game.map((g) => (
              <tr key={g.game_number} className="h-9 border-b border-border">
                <td>{g.game_number}</td>
                <td>{name(g.blue)}</td>
                <td>{name(g.first_pick)}</td>
                <td>{g.first_selection_holder ? name(g.first_selection_holder) : '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Section>
  )
}

/** One card per coming game and team: likeliest bans and first picks, early goals, the thinnest pool. */
export function SeriesPlan({ l, name }: { l: Ledger; name: (s: string) => string }) {
  const teams = Object.entries(l.plan).filter(([, cards]) => cards.length > 0)
  if (teams.length === 0) return null
  return (
    <Section
      title="Plan for the games left"
      sub="Likeliest bans and first picks with what is locked now taken out; a record of their past games, not a forecast"
    >
      <div className="space-y-6">
        {teams.map(([team, cards]) => (
          <div key={team}>
            <h3 className="mb-2 font-semibold">{name(team)}</h3>
            <SmallMultiples
              label={`${name(team)} plan`}
              panels={cards.flatMap((c) => [
                {
                  key: `${c.game_number}b`,
                  title: `Game ${c.game_number}: bans`,
                  items: optionItems(c.forecast.bans),
                },
                {
                  key: `${c.game_number}p`,
                  title: `Game ${c.game_number}: first picks`,
                  items: optionItems(c.forecast.first_picks),
                },
              ])}
            />
            <ul className="mt-3 space-y-1 text-label text-muted-foreground">
              {cards.map((c) => (
                <li key={c.game_number}>
                  Game {c.game_number}
                  {c.goals.length > 0 &&
                    `: first ${c.goals
                      .map(
                        (g) => `${GOALS[g.first as keyof typeof GOALS] ?? g.first} ${xOfN(g.rate)}`,
                      )
                      .join(', ')}`}
                  {c.pressure &&
                    `; fewest open picks: ${c.pressure.player}, ${xOfN(c.pressure.open, 'picks')}`}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Section>
  )
}
