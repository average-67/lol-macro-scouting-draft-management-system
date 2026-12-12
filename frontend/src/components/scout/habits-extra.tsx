import type { ChampionCount, DraftHabitsOut, Rate } from '@/api/generated'
import { percent } from '@/lib/rate'
import { ChampionIcon } from './champion-icon'
import { RateText } from './rate'
import { Card, Grid2, Section } from './section'
import { BarRows, HeatCell, HeatLegend, TableWrap } from './viz'

const pct = (r: Rate) => (r.n ? (100 * r.x) / r.n : undefined)
const ROLES = { top: 'Top', jungle: 'Jungle', mid: 'Mid', bot: 'Bot', support: 'Support' } as const
const HELD = { new: 'new this window', held: 'held from before', faded: 'faded from before' } as const

/** Small word beside a champion: did the habit hold against the team's previous window? */
export function Held({ c }: { c: Pick<ChampionCount, 'held' | 'previous'> }) {
  if (!c.held) return null
  const prev = c.previous && !c.previous.hidden && c.previous.n > 0 ? ` (before: ${c.previous.x}/${c.previous.n})` : ''
  return (
    <span className="text-caption text-faint" title={`${HELD[c.held as keyof typeof HELD] ?? c.held}${prev}`}>
      {HELD[c.held as keyof typeof HELD] ?? c.held}
    </span>
  )
}

function ChampionList({ items }: { items: ChampionCount[] }) {
  return (
    <ul className="space-y-1.5">
      {items.map((c) => (
        <li key={c.champion} className="flex items-center gap-2">
          <ChampionIcon name={c.champion} size={24} />
          <span className="min-w-0 flex-1 truncate">{c.champion}</span>
          <Held c={c} />
          <RateText rate={c.rate} compact />
        </li>
      ))}
    </ul>
  )
}

/** What they ban against the chosen opponent; nothing until an opponent is picked. */
export function TargetBans({ h, opponent }: { h: DraftHabitsOut; opponent?: string }) {
  return (
    <>
      {h.target_bans.length > 0 && opponent && (
        <Section title="What they ban against this opponent" sub="Games they banned it against them, out of their games against them; the tick is the same against every other team">
          <Card title="Target bans">
            <BarRows
              items={h.target_bans.map((t) => ({
                key: t.champion,
                label: (
                  <>
                    <ChampionIcon name={t.champion} size={22} banned />
                    {t.champion}
                  </>
                ),
                rate: t.rate,
                league: pct(t.others),
              }))}
              tone="chart-3"
            />
            <p className="mt-3 text-label text-faint">History, not a forecast.</p>
          </Card>
        </Section>
      )}
    </>
  )
}

/** Everything else the draft-habits endpoint returns, grouped by the question it answers. */
export function HabitsExtra({ h }: { h: DraftHabitsOut }) {
  const side = (label: string, s: DraftHabitsOut['after_win']) =>
    s ? { key: label, label, red: s.red, first: s.first_pick, leagueRed: pct(s.league_red), leagueFirst: pct(s.league_first_pick) } : null
  const after = [side('After a win', h.after_win), side('After a loss', h.after_loss)].filter((x) => x !== null)
  return (
    <>
      {h.specials.length > 0 && (
        <Section title="Picks far above the league" sub="Picked at least 15 points more often than the league, in 8+ of their games">
          <Card title="Their specials">
            <BarRows items={h.specials.map((c) => ({ key: c.champion, label: <><ChampionIcon name={c.champion} size={22} />{c.champion}</>, rate: c.picked, league: pct(c.league_picked) }))} />
          </Card>
        </Section>
      )}

      <Section title="How they open" sub="Side and pick order they start with, and what they do after winning or losing the game before">
        <Grid2>
          <Card title="Which start do they take?" sub="Share of their games; the tick is the league's share">
            <BarRows
              items={h.starts.map((s) => ({
                key: `${s.side}${s.first_pick}`,
                label: `${s.side === 'blue' ? 'Blue' : 'Red'}, ${s.first_pick ? 'first pick' : 'second pick'}`,
                rate: s.rate,
                league: pct(s.league),
                sub: s.won.n > 0 && (
                  <span className="block text-caption text-faint">
                    won <RateText rate={s.won} compact />
                  </span>
                ),
              }))}
            />
          </Card>
          <Card title="Do they change sides in a series?" sub="Out of their games after a win or a loss in the same series; the tick is the league">
            {after.length === 0 ? (
              <p className="text-muted-foreground">No series games after a win or loss in this window.</p>
            ) : (
              <div className="space-y-4">
                {after.map((a) => (
                  <div key={a.key}>
                    <div className="mb-1.5 font-medium">{a.label}</div>
                    <BarRows
                      items={[
                        { key: 'red', label: 'Play red side', rate: a.red, league: a.leagueRed },
                        { key: 'first', label: 'Pick first', rate: a.first, league: a.leagueFirst },
                      ]}
                    />
                  </div>
                ))}
              </div>
            )}
          </Card>
        </Grid2>
      </Section>

      <Section title="Blind picks and pick order" sub="Blind: they pick the role before the opposing laner is known. Order: which of their five picks the role is">
        <Grid2>
          <Card title="Which roles do they pick blind?" sub="Games they picked the role first, out of games both teams picked it; the tick is the league">
            <BarRows items={h.blind.map((b) => ({ key: b.role, label: ROLES[b.role], rate: b.rate, league: pct(b.league) }))} />
            {h.blind_champions.length > 0 && (
              <>
                <div className="mt-4 mb-1.5 text-label text-faint">Champions they pick blind</div>
                <ChampionList items={h.blind_champions} />
              </>
            )}
          </Card>
          <Card title="When does each role get picked?" sub="Share of their games the role was their 1st to 5th pick">
            <TableWrap>
              <table className="w-full min-w-[420px] border-separate border-spacing-0">
                <thead>
                  <tr className="text-left text-label text-muted-foreground">
                    <th className="py-1.5 font-medium">Role</th>
                    {[1, 2, 3, 4, 5].map((k) => (
                      <th key={k} className="text-center font-medium">
                        Pick {k}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {h.pick_order.map((r) => (
                    <tr key={r.role}>
                      <td>{ROLES[r.role]}</td>
                      {r.team.map((x, i) => (
                        <HeatCell key={i} rate={x} />
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableWrap>
            <HeatLegend />
          </Card>
        </Grid2>
      </Section>

      <Section title="By draft phase" sub="The champions they put in each phase: bans 1, picks 1, bans 2, picks 2; out of all their games">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {h.phases.map((p) => (
            <Card key={`${p.kind}${p.number}`} title={`${p.kind === 'ban' ? 'Bans' : 'Picks'}, phase ${p.number}`}>
              <ChampionList items={p.champions.slice(0, 5)} />
            </Card>
          ))}
        </div>
      </Section>
    </>
  )
}

/** How early the league bans a champion: phase-1 bans over all its bans, for the champions shown. */
export function earlyBan(h: DraftHabitsOut, champion: string) {
  const c = h.ban_phase1.find((x) => x.champion === champion)
  return c && c.rate.n >= 15 ? `${percent(c.rate)}% of its bans in the league come before the first pick (${c.rate.x}/${c.rate.n})` : undefined
}
