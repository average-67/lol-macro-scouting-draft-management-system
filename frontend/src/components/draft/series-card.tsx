import { Fragment } from 'react'
import { Hint } from '@/components/shared/hint'
import { Block } from '@/components/shared/layout'
import type { Board, Ledger, Option, PlanCard, PlanGoal } from '@/api/generated'
import { ChampionPicture } from '@/components/shared/champion-picture'
import { ChampionName, PlayerName, TeamName } from '@/components/shared/names'
import { Share } from '@/components/shared/share'
import { Table } from '@/components/ui/table'
import { shareText, xOfN } from '@/lib/stats/shapes'
import { tipOn } from '@/lib/app/tips'
import { shareRow } from '@/lib/draft/share-row'
import type { TipCard } from '@/lib/stats/tip'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { signedText } from '@/lib/text/units'
import { ROLES, seriesLine } from '@/lib/draft/series'
import { GameCards, optionEntries } from './game-grid'

type LanesProps = { lanes: NonNullable<Board['lanes']> }

function laneTip(ln: NonNullable<Board['lanes']>[number]): TipCard {
  const champions = Object.values(ln.champions)
  return {
    title: `${ROLES[ln.role]} lane`,
    sub: champions.join(' against '),
    picture: (
      <span className="flex gap-1">
        {champions.map((c) => (
          <ChampionIcon key={c} name={c} size={28} bare />
        ))}
      </span>
    ),
    rows: [
      { name: 'Gold at 15:00, expected', value: signedText(ln.edge_gold) },
      shareRow('Ahead when they met', ln.met),
    ],
  }
}

export const Lanes = ({ lanes }: LanesProps) => (
  <Block
    mark="sword"
    title="Who is ahead in the lanes picked so far?"
    lead="Plus: the first team of the series leads the lane."
    sub="Expected gold at 15:00, and the games in which the two champions met in that lane."
  >
    <Table label="Lanes table">
      <tbody>
        {lanes.map((ln) => (
          <tr key={ln.role} {...tipOn<HTMLTableRowElement>(laneTip(ln))}>
            <td className="w-24">{ROLES[ln.role]}</td>
            <td>
              <span className="flex items-center gap-2">
                {Object.entries(ln.champions).map(([team, c]) => (
                  <ChampionPicture key={c} of={team} name={c} size={28} />
                ))}
                {ln.rank === 1 && (
                  <span className="text-label text-muted-foreground">biggest lane edge</span>
                )}
              </span>
            </td>
            <td className="font-medium">{signedText(ln.edge_gold)}</td>
            <td>
              <Share share={ln.met} unit="games" percent />
            </td>
          </tr>
        ))}
      </tbody>
    </Table>
  </Block>
)

const GOALS = { herald: 'Herald', grubs: 'Grubs', dragon: 'Dragon' } as const

const goalText = (g: PlanGoal) =>
  `${GOALS[g.first as keyof typeof GOALS] ?? g.first} ${shareText(g.rate)}`

/** Series state, then side and first pick for each game played, from the ledger. */
export function SeriesStart({ l, name }: { l: Ledger; name: (s: string) => string }) {
  return (
    <>
      <p className="mb-3">{seriesLine(l.state, name)}</p>
      {l.side_by_game.length > 0 && (
        <Table label="Side and first pick by game">
          <thead>
            <tr>
              <th>Game</th>
              <th>Blue side</th>
              <th>First pick</th>
              <th>
                <Hint tip="The team with the choice takes the side or the place in the pick order.">
                  Chose the start
                </Hint>
              </th>
            </tr>
          </thead>
          <tbody>
            {l.side_by_game.map((g) => (
              <tr key={g.game_number}>
                <td>{g.game_number}</td>
                <td>
                  <TeamName slug={g.blue} />
                </td>
                <td>
                  <TeamName slug={g.first_pick} />
                </td>
                <td>
                  {g.first_selection_holder ? <TeamName slug={g.first_selection_holder} /> : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      {l.new_on_stage.map((n) => (
        <p key={`${n.game_number}${n.team}`} className="mt-3 text-muted-foreground">
          Game {n.game_number}, <TeamName slug={n.team} />: {n.new.length}/{n.picks} picks new on
          stage
          {n.new.length > 0 && (
            <>
              {' ('}
              {n.new.map((c, i) => (
                <Fragment key={c}>
                  {i > 0 && ', '}
                  <ChampionName name={c} of={n.team} />
                </Fragment>
              ))}
              )
            </>
          )}
          .
        </p>
      ))}
    </>
  )
}

type ThinnestProps = { cards: PlanCard[]; of: string }

const Thinnest = ({ cards, of }: ThinnestProps) =>
  cards
    .filter((c) => c.pressure)
    .map((c, i) => (
      <Fragment key={c.game_number}>
        {i > 0 && '. '}
        Game {c.game_number}: <PlayerName name={c.pressure!.player} of={of} />,{' '}
        {xOfN(c.pressure!.open, 'picks')} open
      </Fragment>
    ))

const ofLeague = (o: Option) => !!o.why.find((w) => w.rate)?.code.startsWith('league')

const bySource = (name: string, lists: Option[][], banned?: boolean) =>
  [false, true]
    .map((league) => ({
      name: `${name}, ${league ? 'by league games' : 'by their own games'}`,
      banned,
      cells: lists.map((list) => optionEntries(list.filter((o) => ofLeague(o) === league))),
    }))
    .filter((row) => row.cells.some((cell) => cell.length > 0))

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
      <GameCards
        label="Plan for the games left"
        columns={teams.map(([team]) => ({ title: name(team), team }))}
        rows={[
          ...bySource(
            'Other first picks',
            next.map((c) => c.forecast.first_picks),
          ),
          ...bySource(
            'Bans',
            next.map((c) => c.forecast.bans),
            true,
          ),
          {
            name: 'Takes first',
            cells: next.map((c) => c.goals.map(goalText).join(', ')),
          },
          {
            name: 'Thinnest pool',
            cells: teams.map(([team, cards]) =>
              cards.some((c) => c.pressure) ? (
                <Thinnest key={team} cards={cards} of={team} />
              ) : undefined,
            ),
          },
        ]}
      />
    </Block>
  )
}
