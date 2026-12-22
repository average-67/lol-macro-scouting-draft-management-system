import type { Board, Ledger, PlanGoal } from '@/api/generated'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { Share } from '@/components/shared/share'
import { Section } from '@/components/shared/section'
import { TableWrap } from '@/components/shared/viz'
import { xOfN } from '@/lib/stats/count'
import { ROLES, seriesLine } from '@/lib/draft/series'
import { GameGrid, optionEntries } from './game-grid'

type LanesProps = { lanes: NonNullable<Board['lanes']> }

export const Lanes = ({ lanes }: LanesProps) => (
  <Section
    title="Lanes picked so far"
    sub="Expected gold at 15:00 for the first team in the series"
  >
    <TableWrap>
      <table className="w-full border-collapse">
        <tbody>
          {lanes.map((ln) => (
            <tr key={ln.role} className="h-11 border-b border-border">
              <td className="w-24">{ROLES[ln.role]}</td>
              <td>
                <span className="flex items-center gap-2">
                  {Object.values(ln.champions).map((c) => (
                    <ChampionIcon key={c} name={c} size={28} />
                  ))}
                  {ln.rank === 1 && (
                    <span className="text-label text-muted-foreground">biggest lane edge</span>
                  )}
                </span>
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
  </Section>
)

const GOALS = { herald: 'Herald', grubs: 'Grubs', dragon: 'Dragon' } as const

const goalText = (g: PlanGoal) =>
  `${GOALS[g.first as keyof typeof GOALS] ?? g.first} ${xOfN(g.rate)}`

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
            <GameGrid
              label={`${name(team)} plan`}
              games={cards.map((c) => ({ n: c.game_number }))}
              rows={[
                {
                  name: 'Bans',
                  banned: true,
                  cells: cards.map((c) => optionEntries(c.forecast.bans)),
                },
                {
                  name: 'First picks',
                  cells: cards.map((c) => optionEntries(c.forecast.first_picks)),
                },
                {
                  name: 'Takes first',
                  cells: cards.map((c) => c.goals.map(goalText).join(', ') || undefined),
                },
                {
                  name: 'Thinnest pool',
                  cells: cards
                    .map(
                      (c) =>
                        c.pressure &&
                        `${c.pressure.player}, ${xOfN(c.pressure.open, 'picks')} open`,
                    )
                    .map((text) => text ?? undefined),
                },
              ]}
            />
          </div>
        ))}
      </div>
    </Section>
  )
}
