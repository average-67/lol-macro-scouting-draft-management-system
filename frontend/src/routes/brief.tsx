import { createFileRoute } from '@tanstack/react-router'
import type { ChampionCount, Rate, SheetOut } from '@/api/generated'
import { useChampions, useFilters, useSheet } from '@/api/generated'
import { ChampionIcon } from '@/components/scout/champion-icon'
import { Bans } from '@/components/scout/champion-lists'
import { LolFilters } from '@/components/scout/lol-filters'
import { OpponentSelect } from '@/components/scout/opponent-select'
import { RateText } from '@/components/scout/rate'
import { type Meta, Cover, Paper, Plan, ReportActions, Tendencies, type Tendency, Topic, useReportMeta } from '@/components/scout/report'
import { type BoardDef, Ed, Kept, PickBox, ReportEditor, type SectionDef, Sections } from '@/components/scout/report-editor'
import { PageHead, Status, useTeamOption } from '@/components/scout/shell'
import { BarRows } from '@/components/scout/viz'
import { percent, solid } from '@/lib/rate'

export const Route = createFileRoute('/brief')({ component: Brief })

const CREDIT = 'League of Legends and its images (Data Dragon) belong to Riot Games.'
// A tendency must be solid (published, n >= 8) and a real habit: at least 1 game in 5.
const habit = (r: Rate) => solid(r) && percent(r) >= 20
const title = (s: string) => s.replace(/^./, (c) => c.toUpperCase())

function Brief() {
  const { team, window, opponent } = Route.useSearch()
  const q = useSheet(team, { opponent: opponent ?? '', window }, { query: { enabled: !!opponent } })
  const s = q.data?.status === 200 ? q.data.data : undefined
  const filters = useFilters(team)
  const meta = useReportMeta(team, opponent, window, filters.data?.status === 200 ? filters.data.data : undefined, s && Math.max(0, ...s.players.map((p) => p.games.n)))
  const pdf = `/api/teams/${team}/sheet.pdf?${new URLSearchParams({ opponent: opponent ?? '', ...(window ? { window } : {}) })}`
  return (
    <>
      <PageHead>
        <OpponentSelect />
        {opponent && <ReportActions pdf={pdf} />}
      </PageHead>
      <LolFilters kinds={['window']} />
      {!opponent && <p className="mt-10 text-muted-foreground">Pick the team you meet to build the match report for the desk.</p>}
      {opponent && <Status pending={q.isPending} status={q.data?.status} code={q.data && q.data.status !== 200 ? q.data.data.code : undefined} />}
      {s && meta.fellBack && <p className="no-print mt-3 text-label text-faint">{meta.opponent} has no games in the selected window, so the brief uses {meta.window}.</p>}
      {s && opponent && <Sheet s={s} meta={meta} team={team} opponent={opponent} window={window} />}
    </>
  )
}

/** The one hero of the cover: the splash of the champion they open the draft with. */
function Splash({ name }: { name?: string }) {
  const { data } = useChampions({ query: { staleTime: Infinity } })
  const id = name && data?.status === 200 ? data.data.find((c) => c.name === name)?.icon : undefined
  return id ? <img src={`https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${id}_0.jpg`} alt="" /> : null
}

const Champ = ({ name, banned }: { name: string; banned?: boolean }) => <ChampionIcon name={name} size={24} banned={banned} />

const side = (who: string) => (['bans', 'picks'] as const).map((what) => ({ id: `${who}-${what}`, label: `${who === 'our' ? 'Our' : 'Their'} ${what}`, kind: 'entity' as const, max: 5, items: [] }))

function Sheet({ s, meta, team, opponent, window }: { s: SheetOut; meta: Meta; team: string; opponent: string; window?: string }) {
  const champions = useChampions({ query: { staleTime: Infinity } })
  const board: BoardDef = {
    title: 'Draft plan',
    noun: 'champion',
    rows: [...side('our'), ...side('their')],
    entity: (champions.data?.status === 200 ? champions.data.data : []).map((c) => ({ name: c.name, icon: <Champ name={c.name} /> })),
  }
  const tag = useTeamOption(team)?.tag
  const forTag = useTeamOption(opponent)?.tag
  const games = Math.max(0, ...s.players.map((p) => p.games.n))
  const meetings = s.bans_on_us[0]?.rate.n ?? 0
  const ban = s.first_bans.find((c) => solid(c.rate))
  const pick = s.first_picks.find((c) => solid(c.rate))
  const aimed = s.bans_on_us.find((c) => solid(c.rate))
  // staples: the most picked champions of every role, best share first
  const staples = Object.entries(s.priority_by_role)
    .flatMap(([role, rows]) => (rows ?? []).map((c) => ({ role, ...c })))
    .filter((c) => solid(c.rate))
    .sort((a, b) => b.rate.x / b.rate.n - a.rate.x / a.rate.n)
  const pool = s.players
    .flatMap((p) => p.champions.map((c) => ({ player: p.name, role: p.role, ...c })))
    .filter((c) => solid(c.games))
    .sort((a, b) => b.games.x / b.games.n - a.games.x / a.games.n)[0]
  const slots = s.fearless_tracker.filter((g) => g.champions.length > 0)
  const first = slots.find((g) => solid(g.champions[0].rate))
  const late = slots.filter((g) => g.game_number >= 3 && solid(g.champions[0].rate)).at(-1)

  const items: Tendency[] = []
  if (ban && habit(ban.rate)) items.push({ icon: <Champ name={ban.champion} banned />, lead: `${ban.champion} is their first ban.`, rest: 'Banned in the first phase in', evidence: <RateText rate={ban.rate} /> })
  if (pick && habit(pick.rate)) items.push({ icon: <Champ name={pick.champion} />, lead: `They open the draft with ${pick.champion}.`, rest: 'First pick of the game in', evidence: <RateText rate={pick.rate} /> })
  if (pool && habit(pool.games)) items.push({ icon: <Champ name={pool.champion} />, lead: `${pool.player} leans on ${pool.champion}.`, rest: 'Played in', evidence: <RateText rate={pool.games} /> })
  if (aimed && habit(aimed.rate)) items.push({ icon: <Champ name={aimed.champion} banned />, lead: `${aimed.champion} gets banned against them.`, rest: `In past meetings with ${meta.opponent}:`, evidence: <RateText rate={aimed.rate} /> })
  if (first && late && habit(first.champions[0].rate) && habit(late.champions[0].rate)) {
    const a = first.champions[0]
    const b = late.champions[0]
    items.push({
      icon: <Champ name={b.champion} />,
      lead: a.champion === b.champion ? `${a.champion} stays their top champion through Fearless game ${late.game_number}.` : `Fearless shift: ${a.champion} in game 1, ${b.champion} by game ${late.game_number}.`,
      rest: 'Most picked or banned.',
      evidence: (
        <>
          Game 1 <RateText rate={a.rate} compact />, game {late.game_number} <RateText rate={b.rate} compact />.
        </>
      ),
    })
  }

  const cell = (c: ChampionCount, label: string, banned?: boolean) => (
    <Kept key={`${label}${c.champion}`} k={`${label}:${c.champion}`}>
      <Champ name={c.champion} banned={banned} />
      <span>
        {c.champion} <span className="text-faint">{label}</span>
      </span>
      <RateText rate={c.rate} compact />
    </Kept>
  )
  const bars = (rows: ChampionCount[], banned?: boolean) => rows.map((c) => ({ key: c.champion, label: (<><ChampionIcon name={c.champion} size={22} banned={banned} />{c.champion}</>), rate: c.rate }))

  const names = [...new Set([...s.first_bans, ...s.first_picks, ...s.bans_on_us, ...s.players.flatMap((p) => p.champions), ...s.fearless_tracker.flatMap((g) => g.champions)].map((c) => c.champion))].sort()

  const sections: SectionDef[] = [
    { id: 'tendencies', title: 'Key tendencies', group: 'cover', render: () => <Tendencies items={items} /> },
    {
      id: 'plan',
      title: 'The plan',
      group: 'cover',
      render: () => (
        <Plan
          cols={[
            { title: 'Bans to make', sub: 'Their staples: most picked in a role', children: <ul>{staples.slice(0, 4).map((c) => cell(c, title(c.role)))}</ul> },
            { title: 'What to expect', sub: 'How they open the draft', children: <ul>{[...s.first_bans.slice(0, 2).map((c) => cell(c, 'ban', true)), ...s.first_picks.slice(0, 2).map((c) => cell(c, 'pick'))]}</ul> },
            {
              title: 'Fearless shift',
              sub: 'Most picked or banned, by game',
              children: (
                <ul>
                  {slots.filter((g) => solid(g.champions[0].rate)).slice(0, 5).map((g) => (
                    <Kept key={g.game_number} k={`game:${g.game_number}`}>
                      <Champ name={g.champions[0].champion} />
                      <span>
                        {g.champions[0].champion} <span className="text-faint">game {g.game_number}</span>
                      </span>
                      <RateText rate={g.champions[0].rate} compact />
                    </Kept>
                  ))}
                </ul>
              ),
            },
          ]}
        />
      ),
    },
    {
      id: 'lineup',
      title: 'The lineup',
      group: 'cover',
      render: () => (
        <div className="rp-block">
          <Ed k="title" text="The lineup" as="h2" className="rp-h2" />
          <ul className="rp-lineup">
            {s.players.map((p) => {
              const main = p.champions.find((c) => !c.games.hidden && c.games.x > 0)
              return (
                <Kept key={p.name} k={p.name}>
                  <span className="text-caption text-faint uppercase">{p.role ?? 'role n/a'}</span>
                  <strong>{p.name}</strong>
                  {main && (
                    <span className="flex items-center gap-1.5">
                      <ChampionIcon name={main.champion} size={22} />
                      <span className="min-w-0 truncate">{main.champion}</span>
                    </span>
                  )}
                  {main && <RateText rate={main.games} compact />}
                </Kept>
              )
            })}
          </ul>
        </div>
      ),
    },
    {
      id: 'draft',
      title: 'Draft tendencies',
      group: 'later',
      render: () => (
        <Topic page title="Draft tendencies" sub="Games out of their games in this window">
          <div className="rp-cols">
            <div>
              <Ed k="h-ban" text="First ban phase" as="h3" />
              <BarRows items={bars(s.first_bans, true)} tone="chart-3" />
            </div>
            <div>
              <Ed k="h-pick" text="First pick of the game" as="h3" />
              <BarRows items={bars(s.first_picks)} />
            </div>
          </div>
        </Topic>
      ),
    },
    {
      id: 'bans',
      title: 'Bans against them',
      group: 'later',
      render: () => (
        <Topic title={`Bans against ${meta.team} by ${meta.opponent}`} sub="History in this window between the two teams, the rate against every other team beside it">
          {s.bans_on_us.length === 0 ? <p className="text-muted-foreground">Under 2 meetings in this window: no history to show.</p> : <Bans title="Banned in meetings" bans={s.bans_on_us} />}
        </Topic>
      ),
    },
    {
      id: 'fearless',
      title: 'Fearless shift by game',
      group: 'later',
      render: () => (
        <Topic page title="Fearless shift by game" sub="Picked or banned in that game of a series, out of their games where the champion was still open">
          <div className="rp-games">
            {s.fearless_tracker.map((g) => (
              <Kept as="div" corner key={g.game_number} k={`game:${g.game_number}`}>
                <Ed k={`h-${g.game_number}`} text={`Game ${g.game_number}`} as="h3" />
                {g.champions.every((c) => c.rate.hidden || c.rate.n === 0) && <p className="text-label text-faint">too few games</p>}
                <ul>
                  {g.champions.filter((c) => !c.rate.hidden && c.rate.n > 0).slice(0, 5).map((c) => (
                    <Kept key={c.champion} k={`${g.game_number}:${c.champion}`}>
                      <span className="flex min-w-0 items-center gap-1.5">
                        <ChampionIcon name={c.champion} size={20} />
                        <span className="truncate">{c.champion}</span>
                      </span>
                      <RateText rate={c.rate} compact />
                    </Kept>
                  ))}
                </ul>
              </Kept>
            ))}
          </div>
        </Topic>
      ),
    },
    {
      id: 'pools',
      title: 'Lineup and pools',
      group: 'later',
      render: () => (
        <Topic title="Lineup and pools" sub="Games on each champion out of the player's games in this window">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-line-strong text-left text-label text-muted-foreground">
                <th className="py-1.5 font-medium">Role</th>
                <th className="py-1.5 font-medium">Player</th>
                <th className="py-1.5 font-medium">Most played</th>
              </tr>
            </thead>
            <tbody>
              {s.players.map((p) => (
                <Kept as="tr" box={false} key={p.name} k={p.name} className="border-b border-border align-top">
                  <td className="py-2 pr-3 text-muted-foreground">
                    <PickBox k={p.name} />
                    {p.role ? title(p.role) : '—'}
                  </td>
                  <td className="py-2 pr-3 font-medium">
                    {p.name}
                    <span className="block text-label font-normal text-faint"><span className="whitespace-nowrap">{p.thin ? 'few games' : `${p.games.x}/${p.games.n} games`}</span></span>
                  </td>
                  <td className="py-2">
                    <ul className="flex flex-wrap gap-x-5 gap-y-1.5">
                      {p.champions
                        .filter((c) => !c.games.hidden && c.games.x > 0)
                        .slice(0, 5)
                        .map((c) => (
                          <Kept key={c.champion} k={`${p.name}:${c.champion}`} className="flex items-center gap-1.5">
                            <ChampionIcon name={c.champion} size={20} />
                            {c.champion} <RateText rate={c.games} compact />
                          </Kept>
                        ))}
                    </ul>
                  </td>
                </Kept>
              ))}
            </tbody>
          </table>
        </Topic>
      ),
    },
  ]

  return (
    <ReportEditor game="lol" team={team} opponent={opponent} window={window} sections={sections} pool={names.map((name) => ({ name, icon: <Champ name={name} /> }))} poolLabel="champions" board={board}>
      <Paper meta={meta} credit={CREDIT} app="Draftbook">
        <Cover
          kicker="Match report · League of Legends"
          team={meta.team}
          forTeam={meta.opponent}
          tag={tag}
          forTag={forTag}
          hero={<Splash name={ban?.champion ?? pick?.champion} />}
          facts={[
            { label: 'Window', value: meta.window },
            { label: 'Games analysed', value: games },
            { label: 'Meetings with you', value: meetings },
            { label: 'Generated', value: meta.date },
          ]}
        >
          <Sections group="cover" />
        </Cover>
        <Sections group="later" />
      </Paper>
    </ReportEditor>
  )
}
