import { Fragment } from 'react'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Block, Note, Part } from '@/components/shared/layout'
import type { Ledger } from '@/api/generated'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { ChampionPicture } from '@/components/shared/champion-picture'
import { ChampionName, PlayerName, TeamName } from '@/components/shared/names'
import { Holds } from '@/components/shared/holds'
import { openComfort } from '@/lib/draft/series'
import { xOfN } from '@/lib/stats/shapes'
import { gamesLine, tip } from '@/lib/stats/tip'
import { cn } from '@/lib/utils'
import { signedText, unitCount } from '@/lib/text/units'

type ChampionsProps = { names: string[]; of: string }

const Champions = ({ names, of }: ChampionsProps) =>
  names.map((c, i) => (
    <Fragment key={c}>
      {i > 0 && ', '}
      <ChampionName name={c} of={of} />
    </Fragment>
  ))

export function ComfortLeft({ l }: { l: Ledger }) {
  return (
    <Block
      mark="crown"
      title="Which comfort picks are left?"
      aside={<Holds kind="player_pools" />}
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
              `${l.coverage[team].filled} of ${l.coverage[team].total} slots covered`
            }
          >
            <ul className="divide-y divide-border border-y border-border">
              {players
                .map((p) => ({ ...p, open: openComfort(p) }))
                .map((p) => (
                  <li
                    key={p.player}
                    data-tip={tip(
                      `${p.player}: ${p.open.length} left`,
                      p.open.length > 0 && `Open: ${p.open.join(', ')}`,
                      p.denied.length > 0 && `Gone: ${p.denied.join(', ')}`,
                    )}
                    className="flex items-center gap-3 py-1.5"
                  >
                    <span className="w-20 shrink-0 truncate font-medium">
                      <PlayerName name={p.player} of={team} />
                    </span>
                    <span
                      className={cn(
                        'w-12 shrink-0 text-label',
                        p.open.length <= 1 && 'text-negative',
                      )}
                    >
                      {p.open.length} left
                    </span>
                    <span className="flex min-w-0 flex-wrap gap-1">
                      {p.open.map((c) => (
                        <ChampionPicture key={c} of={team} name={c} size={26} />
                      ))}
                      {p.denied.map((c) => (
                        <ChampionPicture key={c} of={team} name={c} size={26} quiet />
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
                        data-tip={tip(
                          `${o.champion} into ${a.champion}: ${signedText(o.edge_gold)} gold at 15:00`,
                          `${unitCount(o.lane_games)} of ${o.champion} in the role`,
                          o.met.total > 0
                            ? `${a.champion} behind in ${gamesLine(o.met, 'meetings')}`
                            : 'Never met',
                        )}
                      >
                        <ChampionIcon name={o.champion} size={20} />
                        <ChampionName name={o.champion} of={other(a.team)} />{' '}
                        <span className="font-medium">{signedText(o.edge_gold)}</span>
                        <span className="xn">
                          {o.met.total > 0 ? xOfN(o.met, 'meetings') : 'never met'}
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
