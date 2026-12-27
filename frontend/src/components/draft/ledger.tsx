import { Block } from '@/components/shared/layout'
import type { Ledger } from '@/api/generated'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { Holds } from '@/components/shared/holds'
import { openComfort, ROLES } from '@/lib/draft/series'
import { gamesLine, tip } from '@/lib/stats/tip'
import { cn } from '@/lib/utils'
import { unitCount } from '@/lib/text/units'

export function Plan({ l, us, name }: { l: Ledger; us: string; name: (s: string) => string }) {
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
              className="row-live -mx-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-sm px-1.5"
            >
              <ChampionIcon name={a.champion} size={20} />
              <span>
                Answer {name(a.team)}'s <strong className="font-semibold">{a.champion}</strong>
                {a.role && ` (${ROLES[a.role]})`} with
              </span>
              <ChampionIcon name={o.champion} size={20} />
              <strong className="font-semibold">{o.champion}</strong>
              <span className="text-muted-foreground">
                : expected to lead the lane by <span className="text-gold">{o.edge_gold}</span> gold
                at 15:00
                {a.open.length > 1 &&
                  `; next ${a.open
                    .slice(1, 3)
                    .map((x) => x.champion)
                    .join(', ')}`}
                .
              </span>
              <span className="xn">
                {unitCount(o.lane_games)} in the role
                {o.met.total > 0
                  ? `, ${a.champion} behind in ${o.met.count} of ${o.met.total} meetings`
                  : ', never met'}
              </span>
            </li>
          )
        })}
      </ul>
    </Block>
  )
}

type LedgerProps = { l: Ledger; name: (s: string) => string }

export function ComfortLeft({ l, name }: LedgerProps) {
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
            <h3 className="mb-1 font-semibold">
              {name(team)}
              {l.coverage[team] && (
                <span className="ml-2 xn">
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
                    className="row-live flex items-center gap-3 py-1.5"
                  >
                    <span className="w-20 shrink-0 truncate font-medium">{p.player}</span>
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
                        <ChampionIcon key={c} name={c} size={26} />
                      ))}
                      {p.denied.map((c) => (
                        <ChampionIcon key={c} name={c} size={26} quiet />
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

export function LaneAnswers({ l, name }: LedgerProps) {
  return (
    <>
      {l.answers_left.length === 0 ? (
        <p className="text-muted-foreground">Lock in a pick to see its answers.</p>
      ) : (
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-border text-left text-label text-muted-foreground">
              <th className="py-1.5 font-medium">Pick</th>
              <th className="py-1.5 font-medium">Open answers</th>
              <th className="py-1.5 font-medium">Gone</th>
            </tr>
          </thead>
          <tbody>
            {l.answers_left.map((a) => (
              <tr key={a.champion} className="border-b border-border align-top">
                <td className="py-2">
                  <span className="flex items-center gap-2.5">
                    <ChampionIcon name={a.champion} />
                    <span>
                      {a.champion}
                      <span className="block text-label text-faint">
                        {name(a.team)}
                        {a.role && `, ${a.role}`}
                      </span>
                    </span>
                  </span>
                </td>
                <td className="py-2">
                  <ul className="flex flex-wrap gap-x-4 gap-y-1">
                    {a.open.map((o) => (
                      <li
                        key={o.champion}
                        className="row-live flex items-center gap-1.5 rounded-sm"
                        data-tip={tip(
                          `${o.champion} into ${a.champion}: +${o.edge_gold} gold at 15:00`,
                          `${unitCount(o.lane_games)} of ${o.champion} in the role`,
                          o.met.total > 0
                            ? `${a.champion} behind in ${gamesLine(o.met, 'meetings')}`
                            : 'Never met',
                        )}
                      >
                        <ChampionIcon name={o.champion} size={20} />
                        {o.champion} <span className="text-gold">+{o.edge_gold}</span>
                        <span className="xn">
                          {o.met.total > 0
                            ? `${o.met.count} of ${o.met.total} meetings`
                            : 'never met'}
                        </span>
                      </li>
                    ))}
                    {a.open.length === 0 && <li className="text-faint">none open</li>}
                  </ul>
                </td>
                <td className="py-2 text-muted-foreground">{a.gone.join(', ') || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  )
}
