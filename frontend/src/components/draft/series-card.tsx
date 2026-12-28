import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Block } from '@/components/shared/layout'
import type { Board, Ledger, PlanCard, PlanGoal } from '@/api/generated'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { Share } from '@/components/shared/share'
import { TableWrap } from '@/components/shared/viz'
import { gold } from '@/components/economy/gold'
import { xOfN } from '@/lib/stats/shapes'
import { gamesLine, tip } from '@/lib/stats/tip'
import { ROLES, seriesLine } from '@/lib/draft/series'
import { GameGrid, optionEntries } from './game-grid'

type LanesProps = { lanes: NonNullable<Board['lanes']> }

export const Lanes = ({ lanes }: LanesProps) => (
  <Block
    mark="sword"
    title="Who is ahead in the lanes picked so far?"
    lead="Plus: the first team of the series leads the lane."
    sub="Expected gold at 15:00, and the meetings of the two champions in that lane."
  >
    <TableWrap label="Lanes table">
      <Table>
        <TableBody>
          {lanes.map((ln) => (
            <TableRow
              key={ln.role}
              data-tip={tip(
                `${ROLES[ln.role]}: ${Object.values(ln.champions).join(' against ')}`,
                `${gold(ln.edge_gold)} gold at 15:00, expected`,
                `Met: ${gamesLine(ln.met)}`,
              )}
              className="row-live h-11"
            >
              <TableCell className="w-24">{ROLES[ln.role]}</TableCell>
              <TableCell>
                <span className="flex items-center gap-2">
                  {Object.values(ln.champions).map((c) => (
                    <ChampionIcon key={c} name={c} size={28} />
                  ))}
                  {ln.rank === 1 && (
                    <span className="text-label text-muted-foreground">biggest lane edge</span>
                  )}
                </span>
              </TableCell>
              <TableCell className="text-right font-medium text-gold">
                {gold(ln.edge_gold)}
              </TableCell>
              <TableCell className="text-right">
                <Share share={ln.met} unit="games" percent />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableWrap>
  </Block>
)

const GOALS = { herald: 'Herald', grubs: 'Grubs', dragon: 'Dragon' } as const

const goalText = (g: PlanGoal) =>
  `${GOALS[g.first as keyof typeof GOALS] ?? g.first} ${xOfN(g.rate)}`

/** Series state, then side and first pick for each game played, from the ledger. */
export function SeriesStart({ l, name }: { l: Ledger; name: (s: string) => string }) {
  return (
    <>
      <p className="mb-3">{seriesLine(l.state, name)}</p>
      {l.side_by_game.length > 0 && (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Game</TableHead>
              <TableHead>Blue side</TableHead>
              <TableHead>First pick</TableHead>
              <TableHead>First Selection</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {l.side_by_game.map((g) => (
              <TableRow key={g.game_number} className="h-9">
                <TableCell>{g.game_number}</TableCell>
                <TableCell>{name(g.blue)}</TableCell>
                <TableCell>{name(g.first_pick)}</TableCell>
                <TableCell>
                  {g.first_selection_holder ? name(g.first_selection_holder) : '–'}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {l.new_on_stage.map((n) => (
        <p key={`${n.game_number}${n.team}`} className="mt-3 text-muted-foreground">
          Game {n.game_number}, {name(n.team)}: {n.new.length} of {n.picks} picks new on stage
          {n.new.length > 0 && ` (${n.new.join(', ')})`}.
        </p>
      ))}
    </>
  )
}

const thinnest = (cards: PlanCard[]) =>
  cards
    .flatMap((c) =>
      c.pressure
        ? [`Game ${c.game_number}: ${c.pressure.player}, ${xOfN(c.pressure.open, 'picks')} open`]
        : [],
    )
    .join('. ')

type SeriesPlanProps = { l: Ledger; name: (s: string) => string }

export function SeriesPlan({ l, name }: SeriesPlanProps) {
  const teams = Object.entries(l.plan).filter(([, cards]) => cards.length > 0)
  if (teams.length === 0) return null
  const next = teams.map(([, cards]) => cards[0])
  return (
    <Block
      mark="sword"
      title="What is the plan for the games left?"
      lead="Without the champions that are locked now."
      sub="Likeliest bans and first picks. A record of past games, not a forecast."
    >
      <GameGrid
        label="Plan for the games left"
        columns={teams.map(([team]) => ({ title: name(team) }))}
        rows={[
          { name: 'Bans', banned: true, cells: next.map((c) => optionEntries(c.forecast.bans)) },
          { name: 'First picks', cells: next.map((c) => optionEntries(c.forecast.first_picks)) },
          { name: 'Takes first', cells: next.map((c) => c.goals.map(goalText).join(', ')) },
          { name: 'Thinnest pool', cells: teams.map(([, cards]) => thinnest(cards)) },
        ]}
      />
    </Block>
  )
}
