import type { Ledger } from '@/api/generated'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { Holds } from '@/components/shared/holds'
import { Section } from '@/components/shared/section'
import { ROLES } from '@/lib/draft/series'
import { cn } from '@/lib/utils'

export function Plan({ l, us, name }: { l: Ledger; us: string; name: (s: string) => string }) {
  const rows = l.answers_left.filter((a) => a.team !== us && a.open.length > 0)
  if (rows.length === 0) return null
  return (
    <Section
      title="Counter-plan"
      aside={<Holds kind="lane_flag" />}
      sub="Their picks so far, and the strongest lane answer we can still pick. Ranked by lane gold at 15:00."
    >
      <ul className="space-y-2">
        {rows.map((a) => {
          const o = a.open[0]
          return (
            <li key={a.champion} className="flex flex-wrap items-center gap-x-2 gap-y-1">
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
                {o.lane_games} games in the role
                {o.met.total > 0
                  ? `, ${a.champion} behind in ${o.met.count}/${o.met.total} meetings`
                  : ', never met'}
              </span>
            </li>
          )
        })}
      </ul>
      <p className="mt-3 text-label text-faint">
        There is no live win chance here: on the Accuracy page, calling winners from the draft did
        no better than the season record alone.
      </p>
    </Section>
  )
}

export function LedgerView({ l, name }: { l: Ledger; name: (s: string) => string }) {
  const slugs = Object.keys(l.comfort_left)
  return (
    <>
      <Section
        title="Lane answers still open"
        aside={<Holds kind="lane_flag" />}
        sub="For each pick in this game: champions expected to lead its lane by 250+ gold at 15:00"
      >
        {l.answers_left.length === 0 ? (
          <p className="text-muted-foreground">No pick in this game yet.</p>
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
                          className="flex items-center gap-1.5"
                          title={`${o.lane_games} games in the role`}
                        >
                          <ChampionIcon name={o.champion} size={20} />
                          {o.champion} <span className="text-gold">+{o.edge_gold}</span>
                          <span className="xn">
                            {o.met.total > 0
                              ? `${o.met.count}/${o.met.total} meetings`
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
      </Section>

      <Section
        title="Comfort picks left"
        aside={<Holds kind="next_game_in_list" />}
        sub="Each player's pool champions (recent games, weighted) that are still open in the series"
      >
        <div className="grid gap-8 sm:grid-cols-2">
          {slugs.map((t) => (
            <div key={t}>
              <p className="mb-1 text-label text-muted-foreground">
                {name(t)}
                {l.coverage[t] && (
                  <span className="ml-2 xn">
                    {l.coverage[t].filled}/{l.coverage[t].total} slots covered
                  </span>
                )}
              </p>
              <table className="w-full border-collapse">
                <tbody>
                  {l.comfort_left[t].map((p) => (
                    <tr key={p.player} className="h-9 border-b border-border">
                      <td className="w-24 font-medium">{p.player}</td>
                      <td className={cn('w-16', p.left <= 1 && 'text-negative')}>{p.left} left</td>
                      <td className="text-label text-muted-foreground">{p.champions.join(', ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      </Section>

      {(l.streak_ended.length > 0 || l.new_on_stage.length > 0) && (
        <Section title="Ban streaks and new picks">
          {l.streak_ended.map((s) => (
            <p key={s.champion} className="border-b border-border py-2 text-muted-foreground">
              {name(s.team)} banned {s.champion} in each of the last two games and left it open now.
            </p>
          ))}
          {l.new_on_stage.map((n) => (
            <p
              key={`${n.game_number}${n.team}`}
              className="border-b border-border py-2 text-muted-foreground"
            >
              Game {n.game_number}, {name(n.team)}: {n.new.length} of {n.picks} picks new on stage
              {n.new.length > 0 && ` (${n.new.join(', ')})`}.
            </p>
          ))}
        </Section>
      )}
    </>
  )
}
