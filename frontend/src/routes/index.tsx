import { createFileRoute, Link, useSearch } from '@tanstack/react-router'
import type { ChampionStat, DraftHabitsOut, FearlessOut, Rate, Role } from '@/api/generated'
import { useDraftHabits, useFearless } from '@/api/generated'
import { ChampionIcon, SplashImage } from '@/components/scout/champion-icon'
import { earlyBan, HabitsExtra, Held } from '@/components/scout/habits-extra'
import { LaneLeaders } from '@/components/scout/lane-leaders'
import { RateBar, RateText } from '@/components/scout/rate'
import { Card, Grid2, Panel, Section } from '@/components/scout/section'
import { LolFilters } from '@/components/scout/lol-filters'
import { PageHead, Status } from '@/components/scout/shell'
import { BarRows, HeatCell, HeatLegend, Kpi, KpiStrip, Limited, TableWrap, VerdictBand } from '@/components/scout/viz'
import { percent, solid } from '@/lib/rate'

export const Route = createFileRoute('/')({ component: DraftHabits })

function DraftHabits() {
  const { team, window, opponent, side, game } = Route.useSearch()
  const habits = useDraftHabits(team, { window, opponent, side, game_number: game })
  const fearless = useFearless(team, { window })
  const h = habits.data?.status === 200 ? habits.data.data : undefined
  return (
    <>
      <PageHead games={h?.games}>
        <Link to="/draft" search={{ team, window, opponent: undefined }} className="flex items-center gap-2 rounded-md bg-primary px-3 py-1.5 font-medium text-primary-foreground">
          Open the Draft board <span className="rounded-[4px] border border-current px-1 text-caption">Fearless ready</span>
        </Link>
      </PageHead>
      <LolFilters kinds={['window', 'opponent', 'side', 'game']} games={h?.games} />
      <Status pending={habits.isPending} status={habits.data?.status} code={habits.data && habits.data.status !== 200 ? habits.data.data.code : undefined} />
      {h && <Body opponent={opponent} habits={h} fearless={fearless.data?.status === 200 ? fearless.data.data : undefined} />}
      {fearless.data?.status === 200 && fearless.data.data.champions.length > 0 && (
        <Section title="How their draft shifts in Fearless" sub="Picked or banned in each game of a series, out of their games where it was still open">
          <TableWrap>
          <table className="w-full min-w-[520px] border-separate border-spacing-0">
            <thead>
              <tr className="border-b border-border text-left text-label text-muted-foreground">
                <th className="py-1.5 font-medium">Champion</th>
                {[1, 2, 3, 4, 5].map((g) => (
                  <th key={g} className="w-[14%] py-1.5 text-center font-medium">
                    Game {g}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <Limited items={fearless.data.data.champions} cols={6}>
                {(row) => (
                <tr key={row.champion}>
                  <td>
                    <span className="flex items-center gap-2.5">
                      <ChampionIcon name={row.champion} />
                      {row.champion}
                    </span>
                  </td>
                  {row.team.map((r, i) => (
                    <HeatCell key={i} rate={r} />
                  ))}
                </tr>
                )}
              </Limited>
            </tbody>
          </table>
          </TableWrap>
          <HeatLegend />
        </Section>
      )}
    </>
  )
}

// A verdict needs a solid rate and a real habit, not one game in five.
const strong = (rate: Rate) => solid(rate) && percent(rate) >= 25

function Body({ habits: h, fearless, opponent }: { habits: DraftHabitsOut; fearless?: FearlessOut; opponent?: string }) {
  const { record } = h
  const search = useSearch({ from: '__root__' })
  const verdicts: { lead: string; rest: React.ReactNode }[] = []
  const ban = h.first_bans[0]
  if (ban && strong(ban.rate))
    verdicts.push({ lead: `Plan around ${ban.champion}.`, rest: <>Their most common first-phase ban: <RateText rate={ban.rate} />.</> })
  const pick = h.first_picks[0]
  if (pick && strong(pick.rate))
    verdicts.push({ lead: `Expect ${pick.champion} early.`, rest: <>Picked in their first phase in <RateText rate={pick.rate} />.</> })
  if (solid(record.blue) && solid(record.red) && Math.abs(percent(record.blue) - percent(record.red)) >= 15) {
    const better = percent(record.blue) > percent(record.red) ? 'blue' : 'red'
    verdicts.push({ lead: `They win more on ${better} side.`, rest: <>Blue <RateText rate={record.blue} />, red <RateText rate={record.red} />.</> })
  }

  const slots = (kind: 'ban' | 'pick') => h.slots.filter((s) => s.kind === kind).sort((a, b) => a.number - b.number)
  const pool = h.champions
    .filter((c) => !c.picked.hidden && c.picked.x > 0)
    .sort((a, b) => b.picked.x - a.picked.x)

  const pickBars = h.champions
    .filter((c) => !c.picked.hidden && c.picked.x > 0)
    .sort((a, b) => b.picked.x - a.picked.x)
    .slice(0, 8)
    .map((c) => ({ key: c.champion, label: <><ChampionIcon name={c.champion} size={22} />{c.champion}</>, rate: c.picked, league: c.league_picked.n ? (100 * c.league_picked.x) / c.league_picked.n : undefined }))
  const banBars = h.champions
    .filter((c) => !c.banned.hidden && c.banned.x > 0)
    .sort((a, b) => b.banned.x - a.banned.x)
    .slice(0, 8)
    .map((c) => ({ key: c.champion, label: <><ChampionIcon name={c.champion} size={22} banned />{c.champion}</>, rate: c.banned }))

  return (
    <>
      <VerdictBand
        attn="verdict"
        kicker="Plan for"
        items={verdicts}
        empty="No habit stands out: their draft is spread out in this window."
        image={<SplashImage name={ban?.champion ?? pick?.champion ?? ''} />}
      />
      <Grid2>
        <Card attn="repeat" title="Which bans and picks repeat?" sub="Their first-phase bans and their first pick, out of all their games">
          <div className="grid gap-6 sm:grid-cols-2">
            {[
              { head: 'Banned first', list: h.first_bans, banned: true },
              { head: 'Picked first', list: h.first_picks, banned: false },
            ].map((col) => (
              <div key={col.head} className="min-w-0">
                <div className="mb-1 text-label text-faint">{col.head}</div>
                <ul className="space-y-1.5">
                  {col.list.slice(0, 5).map((c) => (
                    <li key={c.champion} className="flex items-center gap-2">
                      <ChampionIcon name={c.champion} size={28} banned={col.banned} />
                      <span className="min-w-0 flex-1 truncate" title={col.banned ? earlyBan(h, c.champion) : undefined}>{c.champion}</span>
                      <Held c={c} />
                      <RateText rate={c.rate} compact />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Card>
        <Card attn="fearless-shift" title="How does their draft shift in Fearless game 1 to 5?" sub="Picked or banned in that game of a series, out of their games where it was still open">
          {fearless && fearless.champions.length > 0 ? (
            <>
              <p className="mb-3">{fearlessSentence(fearless.champions)}</p>
              <FearlessStrip rows={fearless.champions.slice(0, 5)} />
            </>
          ) : <p className="text-muted-foreground">No series games in this window.</p>}
          <Link to="/draft" search={search} className="mt-3 inline-flex items-center gap-2 text-label text-brand-2 hover:underline">
            <span className="rounded-[4px] border border-brand-2 px-1.5 py-0.5 text-caption">Fearless ready</span> Open the Draft board
          </Link>
        </Card>
      </Grid2>
      <KpiStrip>
        <Kpi label="Won" rate={record.games} />
        <Kpi label="Won on blue side" rate={record.blue} league={record.league_blue} />
        <Kpi label="Won on red side" rate={record.red} />
        {ban && <Kpi label={`First ban: ${ban.champion}`} rate={ban.rate} />}
        {pick && <Kpi label={`First pick: ${pick.champion}`} rate={pick.rate} />}
      </KpiStrip>

      <Grid2>
        <Card title="Which champions do they lean on?" sub="Games picked out of their games; the tick is the league's pick rate">
          <BarRows items={pickBars} />
        </Card>
        <Card title="Which champions do they ban?" sub="Games they banned it out of their games">
          <BarRows items={banBars} tone="chart-3" />
        </Card>
      </Grid2>

      <Section title="What repeats in their draft" sub="Their most common champion in each of their ban and pick slots">
        <Panel>
          <div className="overflow-x-auto">
          {(['ban', 'pick'] as const).map((kind) => (
            <div key={kind} className="grid min-w-[680px] grid-cols-[56px_repeat(5,1fr)] gap-4 py-3 first:pt-0 last:pb-0 [&+&]:border-t [&+&]:border-border">
              <span className="self-center text-label text-faint">{kind === 'ban' ? 'Bans' : 'Picks'}</span>
              {slots(kind).map((s) => {
                const [top, ...rest] = s.champions
                return (
                  <div key={s.number} className="min-w-0">
                    <div className="xn mb-1.5 text-faint">
                      {kind === 'ban' ? 'Ban' : 'Pick'} {s.number}
                    </div>
                    {top && (
                      <div className="flex items-center gap-2.5">
                        <ChampionIcon name={top.champion} size={36} banned={kind === 'ban'} />
                        <div className="min-w-0">
                          <div className="truncate font-medium">{top.champion}</div>
                          <RateText rate={top.rate} />
                        </div>
                      </div>
                    )}
                    <div className="mt-2 flex gap-1">
                      {rest.slice(0, 3).map((c) => (
                        <ChampionIcon key={c.champion} name={c.champion} size={20} banned={kind === 'ban'} />
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          ))}
          </div>
        </Panel>
      </Section>

      <HabitsExtra h={h} opponent={opponent} />

      <Section title="Champion pool" sub="Their most picked champions in this window; Answers lists who leads each lane at 15:00">
        <TableWrap>
        <table className="w-full min-w-[640px] border-collapse">
          <thead>
            <tr className="border-b border-border text-left text-label text-muted-foreground">
              <th className="py-1.5 font-medium">Champion</th>
              <th className="py-1.5 font-medium">Role</th>
              <th className="py-1.5 text-right font-medium">Picked</th>
              <th className="py-1.5 text-right font-medium">Won</th>
              <th className="py-1.5 text-right font-medium">Banned against them</th>
              <th className="py-1.5 text-right font-medium">Lane</th>
            </tr>
          </thead>
          <tbody>
            <Limited items={pool} cols={6}>
              {(c) => <PoolRow key={c.champion} c={c} />}
            </Limited>
          </tbody>
        </table>
        </TableWrap>
      </Section>
    </>
  )
}

function PoolRow({ c }: { c: ChampionStat }) {
  const role = Object.entries(c.roles).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))[0]?.[0]
  return (
    <tr className="row-live h-11 border-b border-border">
      <td>
        <span className="flex items-center gap-2.5">
          <ChampionIcon name={c.champion} size={28} />
          <span className="font-medium">{c.champion}</span>
        </span>
      </td>
      <td className="text-muted-foreground capitalize">{role ?? '—'}</td>
      <td className="text-right">
        <RateBar rate={c.picked} />
        <RateText rate={c.picked} />
        <span className="ml-2">
          <Held c={c} />
        </span>
      </td>
      <td className="text-right">
        <RateText rate={c.won} />
      </td>
      <td className="text-right">
        <RateText rate={c.banned_against} />
      </td>
      <td className="text-right">
        <LaneLeaders champion={c.champion} role={role as Role | undefined} label="Answers" />
      </td>
    </tr>
  )
}

/**
 * One plain sentence on the shift from game 1 to games 3-5. The games that reached game g are read as the largest `n`
 * in that column (a lower bound: each row leaves out games where its champion was locked); under 8 there is no verdict.
 */
function fearlessSentence(rows: FearlessOut['champions']) {
  const games = (g: number) => Math.max(0, ...rows.map((r) => r.team[g]?.n ?? 0))
  const top = (g: number) => rows.filter((r) => solid(r.team[g])).sort((a, b) => b.team[g].x / b.team[g].n - a.team[g].x / a.team[g].n)[0]
  const said = [0, 2, 3, 4].flatMap((g) => {
    const r = top(g)
    return r ? [`${r.champion} in game ${g + 1} (${percent(r.team[g])}%, ${r.team[g].x}/${r.team[g].n} games)`] : []
  })
  const few = [2, 3, 4].filter((g) => games(g) < 8).map((g) => (games(g) === 0 ? `none went to game ${g + 1}` : `${games(g)} ${games(g) === 1 ? 'game' : 'games'} went to game ${g + 1}`))
  return [said.length ? `Their most picked or banned champion: ${said.join(', ')}.` : '', few.length ? `Only ${few.join(' and ')}: too few for a verdict.` : ''].filter(Boolean).join(' ')
}

/** Game 1 to 5 as five small cells per champion: shade is the share, the text is x/n; hover for the sentence. */
function FearlessStrip({ rows }: { rows: FearlessOut['champions'] }) {
  return (
    <div className="space-y-1.5">
      <div className="grid grid-cols-[7.5rem_repeat(5,1fr)] gap-1.5 text-center text-caption text-faint">
        <span />
        {[1, 2, 3, 4, 5].map((g) => (
          <span key={g}>Game {g}</span>
        ))}
      </div>
      {rows.map((row) => (
        <div key={row.champion} className="grid grid-cols-[7.5rem_repeat(5,1fr)] items-center gap-1.5">
          <span className="flex min-w-0 items-center gap-2">
            <ChampionIcon name={row.champion} size={24} />
            <span className="truncate">{row.champion}</span>
          </span>
          {row.team.map((r, i) => {
            const empty = r.hidden || r.n === 0
            return (
              <span
                key={i}
                title={empty ? 'Not open in this window' : `Game ${i + 1}: ${row.champion} in ${r.x} of ${r.n} games${r.thin ? ' (few games)' : ''}`}
                className="relative grid h-9 place-items-center overflow-hidden rounded-[4px] bg-track text-caption leading-tight tabular-nums"
              >
                {!empty && <span className="absolute inset-0 bg-chart-1" style={{ opacity: r.thin ? 0.12 : 0.1 + 0.35 * (r.x / r.n) }} />}
                <span className="relative text-foreground">{empty ? '—' : <>{percent(r)}%<br />{r.x}/{r.n}</>}</span>
              </span>
            )
          })}
        </div>
      ))}
    </div>
  )
}
