import { PlayerFlag } from '@/components/shared/pictures/player-flag'
import { Fragment } from 'react'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Block, Note, Part } from '@/components/shared/layout/block'
import type { AnswersLeft, ComfortLeft as Player, LaneCounter, Ledger } from '@/api/generated'
import { ChampionIcon } from '@/components/shared/pictures/champion-icon'
import { ChampionPicture } from '@/components/shared/pictures/champion-picture'
import { ChampionName, PlayerName, TeamName } from '@/components/shared/layout/names'
import { Holds } from '@/components/shared/cards/holds'
import { openComfort } from '@/lib/draft/series'
import { percentText } from '@/lib/stats/shapes'
import { tipOn } from '@/lib/app/tips/tips'
import type { TipCard } from '@/lib/stats/tip'
import { shareRow } from '@/lib/stats/tip-cards'
import { signedText, unitCount } from '@/lib/text/units'

type ChampionsProps = { names: string[]; of: string }

const Champions = ({ names, of }: ChampionsProps) =>
  names.map((c, i) => (
    <Fragment key={c}>
      {i > 0 && ', '}
      <ChampionName name={c} of={of} />
    </Fragment>
  ))

function playerTip(p: Player & { open: string[] }): TipCard {
  const row = (name: string, gone?: boolean) => ({
    name,
    icon: <ChampionIcon name={name} size={20} quiet={gone} bare />,
    note: gone ? 'gone' : undefined,
  })
  return {
    title: p.player,
    count: `${p.open.length} left`,
    rows: [...p.open.map((c) => row(c)), ...p.denied.map((c) => row(c, true))],
  }
}

const answerTip = (o: LaneCounter, a: AnswersLeft): TipCard => ({
  title: `${o.champion} into ${a.champion}`,
  sub: `Gold at 15:00 from ${unitCount(o.lane_games)} of ${o.champion} in the role`,
  value: signedText(o.edge_gold),
  rows: [
    o.met.total > 0 ? shareRow(`${a.champion} behind when they met`, o.met) : { name: 'Never met' },
  ],
})

export function ComfortLeft({ l }: { l: Ledger }) {
  return (
    <Block
      mark="crown"
      title="Which comfort picks are left?"
      test={<Holds kind="player_pools" />}
      lead="Grey: locked, banned or picked."
      sub="Each player's pool champions: recent games, weighted."
    >
      <div className="grid gap-8 @md:grid-cols-2">
        {Object.entries(l.comfort_left).map(([team, players]) => (
          <Part
            key={team}
            title={<TeamName slug={team} />}
            note={
              l.coverage[team] &&
              `${l.coverage[team].filled}/${l.coverage[team].total} slots covered`
            }
          >
            <ul className="divide-y divide-border border-y border-border">
              {players
                .map((p) => ({ ...p, open: openComfort(p) }))
                .map((p) => (
                  <li
                    key={p.player}
                    {...tipOn(playerTip(p))}
                    className="flex items-center gap-3 py-1.5"
                  >
                    <span className="w-20 shrink-0 truncate font-medium">
                      <PlayerFlag handle={p.player} />
                      <PlayerName name={p.player} of={team} />
                    </span>
                    <span className="w-12 shrink-0 text-label">{p.open.length} left</span>
                    <span className="flex min-w-0 flex-wrap gap-1">
                      {p.open.map((c) => (
                        <ChampionPicture key={c} of={team} name={c} size={24} />
                      ))}
                      {p.denied.map((c) => (
                        <ChampionPicture key={c} of={team} name={c} size={24} quiet />
                      ))}
                    </span>
                  </li>
                ))}
            </ul>
          </Part>
        ))}
      </div>
    </Block>
  )
}

type SidesProps = { l: Ledger; us: string; them: string }

export function LaneAnswers({ l, us, them }: SidesProps) {
  const other = (team: string) => (team === us ? them : us)
  return (
    <>
      {l.answers_left.length === 0 ? (
        <Note>Lock in a pick to see its answers.</Note>
      ) : (
        <Table label="Lane answers">
          <TableHeader>
            <TableRow>
              <TableHead className="@md:w-64">Pick</TableHead>
              <TableHead className="text-left">Open answers</TableHead>
              <TableHead className="text-left">Gone</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {l.answers_left.map((a) => (
              <TableRow key={a.champion} className="align-top">
                <TableCell>
                  <span className="flex items-center gap-2.5">
                    <ChampionIcon name={a.champion} />
                    <span>
                      <ChampionName name={a.champion} of={a.team} />
                      <span className="block text-label text-faint">
                        <TeamName slug={a.team} />
                        {a.role && `, ${a.role}`}
                      </span>
                    </span>
                  </span>
                </TableCell>
                <TableCell className="text-left">
                  <ul className="flex flex-wrap gap-x-4 gap-y-1">
                    {a.open.map((o) => (
                      <li
                        key={o.champion}
                        className="flex items-center gap-1.5 rounded-sm"
                        {...tipOn(answerTip(o, a))}
                      >
                        <ChampionIcon name={o.champion} size={20} />
                        <ChampionName name={o.champion} of={other(a.team)} />{' '}
                        <span className="font-medium">{signedText(o.edge_gold)}</span>
                        <span className="xn">
                          {o.met.total > 0 ? percentText(o.met) : 'never met'}
                        </span>
                      </li>
                    ))}
                    {a.open.length === 0 && <li className="text-faint">none open</li>}
                  </ul>
                </TableCell>
                <TableCell className="text-left text-muted-foreground">
                  {a.gone.length > 0 ? <Champions names={a.gone} of={other(a.team)} /> : '—'}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </>
  )
}
