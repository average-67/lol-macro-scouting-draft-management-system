import { Fragment } from 'react'
import { Block } from '@/components/shared/layout'
import type { Ledger } from '@/api/generated'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { ChampionPicture } from '@/components/shared/champion-picture'
import { ChampionName, PlayerName, TeamName } from '@/components/shared/names'
import { Holds } from '@/components/shared/holds'
import { Table } from '@/components/ui/table'
import { openComfort, ROLES } from '@/lib/draft/series'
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

type SidesProps = { l: Ledger; us: string; them: string }

export function Plan({ l, us }: Omit<SidesProps, 'them'>) {
  const rows = l.answers_left.filter((a) => a.team !== us && a.open.length > 0)
  if (rows.length === 0) return null
  return (
    <Block
      className="mt-(--g)"
      mark="sword"
      title="What do we pick into theirs?"
      aside={<Holds kind="lane_flag" />}
      lead="Their picks so far, and our strongest lane answer still open."
      sub="Ranked by expected lane gold at 15:00."
    >
      <ul className="space-y-2">
        {rows.map((a) => {
          const o = a.open[0]
          return (
            <li
              key={a.champion}
              data-tip={tip(
                `${o.champion} into ${a.champion}`,
                `${o.edge_gold} gold ahead at 15:00, expected`,
                `${unitCount(o.lane_games)} of ${o.champion} in the role`,
                o.met.total > 0
                  ? `Met: ${a.champion} behind in ${gamesLine(o.met, 'meetings')}`
                  : 'Never met',
              )}
              className="-mx-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-sm px-1.5"
            >
              <ChampionIcon name={a.champion} size={20} />
              <span>
                Answer <TeamName slug={a.team} />
                's{' '}
                <strong className="font-semibold">
                  <ChampionName name={a.champion} of={a.team} />
                </strong>
                {a.role && ` (${ROLES[a.role]})`} with
              </span>
              <ChampionIcon name={o.champion} size={20} />
              <strong className="font-semibold">
                <ChampionName name={o.champion} of={us} />
              </strong>
              <span className="text-muted-foreground">
                : expected to lead the lane by{' '}
                <span className="font-medium text-foreground">{o.edge_gold}</span> gold at 15:00
                {a.open.length > 1 && (
                  <>
                    ; next <Champions names={a.open.slice(1, 3).map((x) => x.champion)} of={us} />
                  </>
                )}
                .
              </span>
              <span className="xn">
                {unitCount(o.lane_games)} in the role
                {o.met.total > 0
                  ? `, ${a.champion} behind in ${o.met.count}/${o.met.total} meetings`
                  : ', never met'}
              </span>
            </li>
          )
        })}
      </ul>
    </Block>
  )
}

export function ComfortLeft({ l }: { l: Ledger }) {
  return (
    <Block
      className="mt-(--g)"
      mark="crown"
      title="Which comfort picks are left?"
      aside={<Holds kind="next_game_in_list" />}
      lead="Grey: locked, banned or picked."
      sub="Each player's pool champions: recent games, weighted."
    >
      <div className="grid gap-8 sm:grid-cols-2">
        {Object.entries(l.comfort_left).map(([team, players]) => (
          <div key={team}>
            <h3 className="mb-1 text-section font-semibold">
              <TeamName slug={team} />{' '}
              {l.coverage[team] && (
                <span className="ml-1 xn">
                  {l.coverage[team].filled} of {l.coverage[team].total} slots covered
                </span>
              )}
            </h3>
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
          </div>
        ))}
      </div>
    </Block>
  )
}

export function LaneAnswers({ l, us, them }: SidesProps) {
  const other = (team: string) => (team === us ? them : us)
  return (
    <>
      {l.answers_left.length === 0 ? (
        <p className="text-muted-foreground">Lock in a pick to see its answers.</p>
      ) : (
        <Table label="Lane answers">
          <thead>
            <tr>
              <th className="sm:w-64">Pick</th>
              <th className="text-left">Open answers</th>
              <th className="text-left">Gone</th>
            </tr>
          </thead>
          <tbody>
            {l.answers_left.map((a) => (
              <tr key={a.champion} className="align-top">
                <td>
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
                </td>
                <td className="text-left">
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
                </td>
                <td className="text-left text-muted-foreground">
                  {a.gone.length > 0 ? <Champions names={a.gone} of={other(a.team)} /> : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </>
  )
}
