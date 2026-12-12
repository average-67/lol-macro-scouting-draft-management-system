import { createFileRoute } from '@tanstack/react-router'
import type { ChampionCount, Rate, SheetOut } from '@/api/generated'
import { useChampions, useFilters, useSheet } from '@/api/generated'
import { ChampionIcon } from '@/components/scout/champion-icon'
import { LolFilters } from '@/components/scout/lol-filters'
import { OpponentSelect, useOpponentOff } from '@/components/scout/opponent-select'
import { RateText } from '@/components/scout/rate'
import { type Meta, Cover, Paper, Plan, ReportActions, Tendencies, type Tendency, Tile, Tiles, Topic, useReportMeta } from '@/components/scout/report'
import { type BoardDef, Ed, ReportEditor, type SectionDef, Sections } from '@/components/scout/report-editor'
import { NeedOpponent, NOT_IN_DATA, NotInData, useVersus } from '@/components/scout/team-picker'
import { PageHead, Status, useChooseTeam, useTeamOption } from '@/components/scout/shell'
import { percent, solid } from '@/lib/rate'

export const Route = createFileRoute('/report')({ component: Brief })

const CREDIT = 'League of Legends and its images (Data Dragon) belong to Riot Games.'
// A tendency must be solid (published, n >= 8) and a real habit: at least 1 game in 5.
const habit = (r: Rate) => solid(r) && percent(r) >= 20
const title = (s: string) => s.replace(/^./, (c) => c.toUpperCase())

function Brief() {
  const off = useOpponentOff()
  const { team, window, opponent } = Route.useSearch()
  const { missing, title } = useVersus()
  const choose = useChooseTeam()
  const filters = useFilters(team)
  const fd = filters.data?.status === 200 ? filters.data.data : undefined
  // shortcut: /sheet needs an opponent; with the coach's team not in the data a team they met stands in and every part aimed at it is left out. Upgrade: an optional opponent on /sheet.
  const stand = missing && !window?.startsWith('last-') ? fd?.opponents?.[0]?.team : undefined
  const against = opponent ?? stand
  const q = useSheet(team, { opponent: against ?? '', window }, { query: { enabled: !!against } })
  const s = q.data?.status === 200 ? q.data.data : undefined
  const meta = useReportMeta(team, opponent, window, fd, s && Math.max(0, ...s.players.map((p) => p.games.n)))
  return (
    <>
      <PageHead title={title} answer={s?.window}>
        <button type="button" onClick={choose} className="rounded-md border border-border px-2 py-1 text-label hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring">
          Change their team
        </button>
        <OpponentSelect />
        {against && <ReportActions ready={!!s} />}
      </PageHead>
      <LolFilters kinds={['window']} answer={s?.window} />
      {missing && window?.startsWith('last-') && <p className="mt-3 text-muted-foreground">Without your team the report needs a season, event or patch range: Last N games cannot be read alone here.</p>}
      {missing && <NotInData what="this report leaves out what they aim at you." />}
      {!against && !missing && <NeedOpponent off={off} missing="If your team is not in the list, the report still works and leaves out what they aim at you." what="The match report is a one-page plan for the desk: how they draft, what they aim at you and the series ahead, ready to edit and print." />}
      {against && <Status pending={q.isPending} res={q.data} />}
      {s && opponent && meta.fellBack && <p className="no-print mt-3 text-label text-faint">{meta.opponent} has no games in the selected window, so the report uses {meta.window}.</p>}
      {s && against && <Sheet s={s} meta={opponent ? meta : { ...meta, opponent: 'your team' }} team={team} opponent={opponent} window={window} />}
    </>
  )
}

/** The one hero of the cover: the splash of the champion they open the draft with. */
function Splash({ name }: { name?: string }) {
  const { data } = useChampions({ query: { staleTime: Infinity } })
  const id = name && data?.status === 200 ? data.data.find((c) => c.name === name)?.icon : undefined
  return id ? <img src={`https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${id}_0.jpg`} alt="" /> : null
}

/** Large icons: the sheet is read at a glance. */
const Champ = ({ name, banned }: { name: string; banned?: boolean }) => <ChampionIcon name={name} size={44} banned={banned} />

const side = (who: string) => (['bans', 'picks'] as const).map((what) => ({ id: `${who}-${what}`, label: `${who === 'our' ? 'Our' : 'Their'} ${what}`, kind: 'entity' as const, max: 5, items: [] }))

function Sheet({ s, meta, team, opponent, window }: { s: SheetOut; meta: Meta; team: string; opponent?: string; window?: string }) {
  const champions = useChampions({ query: { staleTime: Infinity } })
  const board: BoardDef = {
    title: 'Draft plan',
    noun: 'champion',
    rows: [...side('our'), ...side('their')],
    entity: (champions.data?.status === 200 ? champions.data.data : []).map((c) => ({ name: c.name, icon: <Champ name={c.name} /> })),
  }
  const tag = useTeamOption(team)?.tag
  const forTag = useTeamOption(opponent)?.tag
  const aimedAtYou = opponent ? s.bans_on_us : []
  const games = Math.max(0, ...s.players.map((p) => p.games.n))
  const meetings = aimedAtYou[0]?.rate.n ?? 0
  const ban = s.first_bans.find((c) => solid(c.rate))
  const pick = s.first_picks.find((c) => solid(c.rate))
  const aimed = aimedAtYou.find((c) => solid(c.rate))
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
  if (ban && habit(ban.rate)) items.push({ icon: <Champ name={ban.champion} banned />, label: 'Their first ban', name: ban.champion, rate: ban.rate, drag: { name: ban.champion } })
  if (pick && habit(pick.rate)) items.push({ icon: <Champ name={pick.champion} />, label: 'Their first pick', name: pick.champion, rate: pick.rate, drag: { name: pick.champion } })
  if (pool && habit(pool.games)) items.push({ icon: <Champ name={pool.champion} />, label: `${pool.player} plays`, name: pool.champion, rate: pool.games, drag: { name: pool.champion } })
  if (aimed && habit(aimed.rate)) items.push({ icon: <Champ name={aimed.champion} banned />, label: `Banned vs ${meta.opponent}`, name: aimed.champion, rate: aimed.rate, drag: { name: aimed.champion } })
  if (first && late && habit(first.champions[0].rate) && habit(late.champions[0].rate)) {
    const a = first.champions[0]
    const b = late.champions[0]
    items.push({
      icon: <Champ name={b.champion} />,
      label: `Fearless game ${late.game_number}`,
      name: b.champion,
      sub: a.champion === b.champion ? undefined : (
        <>
          game 1: {a.champion} <RateText rate={a.rate} compact />
        </>
      ),
      rate: b.rate,
      drag: { name: b.champion },
    })
  }

  // `kind` keeps the keys of each list apart, so hiding or ordering one list leaves the others alone
  const cells = (rows: ChampionCount[], kind: 'ban' | 'pick' | 'aimed') => rows.slice(0, 5).map((c) => <Tile key={c.champion} k={`${kind}:${c.champion}`} icon={<Champ name={c.champion} banned={kind !== 'pick'} />} name={c.champion} rate={c.rate} drag={{ name: c.champion }} />)

  const names = [...new Set([...s.first_bans, ...s.first_picks, ...aimedAtYou, ...s.players.flatMap((p) => p.champions), ...s.fearless_tracker.flatMap((g) => g.champions)].map((c) => c.champion))].sort()

  const sections: SectionDef[] = [
    { id: 'tendencies', title: 'Main calls', group: 'cover', render: () => <Tendencies items={items} /> },
    {
      id: 'lineup',
      title: 'The lineup',
      group: 'cover',
      render: () => (
        <div className="rp-block">
          <Ed k="title" text="The lineup" as="h2" className="rp-h2" />
          <Tiles cols={5}>
            {s.players.map((p) => {
              const main = p.champions.find((c) => !c.games.hidden && c.games.x > 0)
              return <Tile key={p.name} k={p.name} icon={main ? <Champ name={main.champion} /> : null} label={p.role ? title(p.role) : 'Role n/a'} name={p.name} sub={main?.champion} rate={main?.games} drag={main && { name: main.champion }} />
            })}
          </Tiles>
        </div>
      ),
    },
    {
      id: 'plan',
      title: 'Bans and picks',
      group: 'later',
      render: () => (
        <Topic page title="Bans and picks">
          <Plan
            rows={[
              { title: 'Bans to make: their staples', children: <Tiles>{staples.slice(0, 5).map((c) => <Tile key={c.role + c.champion} k={`staple:${c.role}:${c.champion}`} icon={<Champ name={c.champion} />} label={title(c.role)} name={c.champion} rate={c.rate} drag={{ name: c.champion }} />)}</Tiles> },
              { title: 'They ban first', children: <Tiles>{cells(s.first_bans, 'ban')}</Tiles> },
              { title: 'They pick first', children: <Tiles>{cells(s.first_picks, 'pick')}</Tiles> },
              ...(aimedAtYou.length > 0 ? [{ title: `Banned against them by ${meta.opponent}`, children: <Tiles>{cells(aimedAtYou.filter((c) => !c.rate.hidden && c.rate.n > 0), 'aimed')}</Tiles> }] : []),
              {
                title: 'Fearless: top champion by game',
                children: (
                  <Tiles>
                    {slots.filter((g) => solid(g.champions[0].rate)).slice(0, 5).map((g) => <Tile key={g.game_number} k={`game:${g.game_number}`} icon={<Champ name={g.champions[0].champion} />} label={`Game ${g.game_number}`} name={g.champions[0].champion} rate={g.champions[0].rate} drag={{ name: g.champions[0].champion }} />)}
                  </Tiles>
                ),
              },
            ]}
          />
        </Topic>
      ),
    },
  ]

  return (
    <ReportEditor game="lol" team={team} opponent={opponent ?? NOT_IN_DATA} window={window} sections={sections} pool={names.map((name) => ({ name, icon: <ChampionIcon name={name} size={32} /> }))} poolLabel="champions" board={board}>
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
            { label: 'Games analysed', value: `${games} games` },
            ...(opponent ? [{ label: 'Meetings with you', value: `${meetings} games` }] : []),
          ]}
        >
          <Sections group="cover" />
        </Cover>
        <Sections group="later" />
      </Paper>
    </ReportEditor>
  )
}
