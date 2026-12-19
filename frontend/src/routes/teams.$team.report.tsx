import { createFileRoute } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import type { ChampionCount, Rate, SheetOut } from '@/api/generated'
import { useChampions, useFilters, useSheet } from '@/api/generated'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { LolFilters } from '@/components/legacy/lol-filters'
import { OpponentSelect, useOpponentOff } from '@/components/legacy/opponent-select'
import {
  type Meta,
  Cover,
  Paper,
  Plan,
  ReportActions,
  Tendencies,
  type Tendency,
  Tile,
  Tiles,
  Topic,
  useReportMeta,
} from '@/components/report/report'
import {
  type BoardDef,
  Ed,
  ReportEditor,
  type SectionDef,
  Sections,
} from '@/components/report/report-editor'
import {
  NeedOpponent,
  NOT_IN_DATA,
  NotInData,
  useChooseTeam,
  useVersus,
} from '@/components/legacy/team-picker'
import { PageHead, Status } from '@/components/legacy/page-head'
import { useLegacySearch, useTeamOption } from '@/hooks/use-legacy-search'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { percent, solid } from '@/lib/stats/rate'

export const Route = createFileRoute('/teams/$team/report')({
  validateSearch: pageSearch(...PAGE_KEYS.report),
  component: Brief,
})

const CREDIT = 'League of Legends and its images (Data Dragon) belong to Riot Games.'
// A tendency must be solid (published, n >= 8) and a real habit: at least 1 game in 5.
const habit = (r: Rate) => solid(r) && percent(r) >= 20
const title = (s: string) => s.replace(/^./, (c) => c.toUpperCase())

function Brief() {
  const off = useOpponentOff()
  const { team, window, opponent } = useLegacySearch()
  const { missing, title } = useVersus()
  const choose = useChooseTeam()
  const filters = useFilters(team)
  const fd = filters.data?.status === 200 ? filters.data.data : undefined
  // shortcut: /sheet needs an opponent; with the coach's team not in the data a team they met stands in and every part aimed at it is left out. Upgrade: an optional opponent on /sheet.
  const stand = missing ? fd?.opponents?.[0]?.team : undefined
  const against = opponent ?? stand
  const q = useSheet(team, { opponent: against ?? '', window }, { query: { enabled: !!against } })
  const s = q.data?.status === 200 ? q.data.data : undefined
  const meta = useReportMeta(team, opponent, window, fd, s?.scope.window)
  return (
    <>
      <PageHead title={title} answer={s?.scope}>
        <button
          type="button"
          onClick={choose}
          className="rounded-md border border-border px-2 py-1 text-label hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
        >
          Change their team
        </button>
        <OpponentSelect />
        {against && <ReportActions ready={!!s} />}
      </PageHead>
      <LolFilters kinds={['window']} answer={s?.scope} />
      {missing && <NotInData what="this report leaves out what they aim at you." />}
      {!against && !missing && (
        <NeedOpponent
          off={off}
          missing="If your team is not in the list, the report still works and leaves out what they aim at you."
          what="The match report is a plan of one to three printable pages for the desk: how they draft, what they aim at you and the series ahead, ready to edit and print."
        />
      )}
      {against && <Status pending={q.isPending} res={q.data} />}
      {s && against && <Sheet s={s} meta={meta} team={team} opponent={opponent} window={window} />}
    </>
  )
}

/** The one hero of the cover: the splash of the champion they open the draft with. */
function Splash({ name }: { name?: string }) {
  const { data } = useChampions({ query: { staleTime: Infinity } })
  const id = name && data?.status === 200 ? data.data.find((c) => c.name === name)?.icon : undefined
  return id ? (
    <img src={`https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${id}_0.jpg`} alt="" />
  ) : null
}

/** Large icons: the sheet is read at a glance. */
const Champ = ({ name, banned }: { name: string; banned?: boolean }) => (
  <ChampionIcon name={name} size={44} banned={banned} />
)

const side = (who: string) =>
  (['bans', 'picks'] as const).map((what) => ({
    id: `${who}-${what}`,
    label: `${who === 'our' ? 'Our' : 'Their'} ${what}`,
    kind: 'entity' as const,
    max: 5,
    items: [],
  }))

function Sheet({
  s,
  meta,
  team,
  opponent,
  window,
}: {
  s: SheetOut
  meta: Meta
  team: string
  opponent?: string
  window?: string
}) {
  const champions = useChampions({ query: { staleTime: Infinity } })
  const board: BoardDef = {
    title: 'Draft plan',
    noun: 'champion',
    rows: [...side('our'), ...side('their')],
    entity: (champions.data?.status === 200 ? champions.data.data : []).map((c) => ({
      name: c.name,
      icon: <Champ name={c.name} />,
    })),
  }
  const tag = useTeamOption(team)?.tag
  const forTag = useTeamOption(opponent)?.tag
  const aimedAtYou = opponent ? s.our_bans.map((b) => ({ champion: b.subject, rate: b.rate })) : []
  const games = Math.max(0, ...s.players.map((p) => p.played.n))
  const meetings = aimedAtYou[0]?.rate.n ?? 0
  const ban = s.first_bans.find((c) => solid(c.rate))
  const pick = s.first_picks.find((c) => solid(c.rate))
  const aimed = aimedAtYou.find((c) => solid(c.rate))
  const pool = s.players
    .flatMap((p) => p.champions.map((c) => ({ player: p.name, role: p.role, ...c })))
    .filter((c) => solid(c.games))
    .sort((a, b) => b.games.x / b.games.n - a.games.x / a.games.n)[0]

  const items: Tendency[] = []
  if (ban && habit(ban.rate))
    items.push({
      icon: <Champ name={ban.champion} banned />,
      label: 'Their first ban',
      name: ban.champion,
      rate: ban.rate,
      drag: { name: ban.champion },
    })
  if (pick && habit(pick.rate))
    items.push({
      icon: <Champ name={pick.champion} />,
      label: 'Their first pick',
      name: pick.champion,
      rate: pick.rate,
      drag: { name: pick.champion },
    })
  if (pool && habit(pool.games))
    items.push({
      icon: <Champ name={pool.champion} />,
      label: `${pool.player} plays`,
      name: pool.champion,
      rate: pool.games,
      drag: { name: pool.champion },
    })
  if (aimed && habit(aimed.rate))
    items.push({
      icon: <Champ name={aimed.champion} banned />,
      label: `Banned vs ${meta.opponent}`,
      name: aimed.champion,
      rate: aimed.rate,
      drag: { name: aimed.champion },
    })

  // `kind` keeps the keys of each list apart, so hiding or ordering one list leaves the others alone
  const cells = (rows: ChampionCount[], kind: 'ban' | 'pick' | 'aimed') =>
    rows
      .filter((c) => c.rate.n > 0)
      .slice(0, 5)
      .map((c) => (
        <Tile
          key={c.champion}
          k={`${kind}:${c.champion}`}
          icon={<Champ name={c.champion} banned={kind !== 'pick'} />}
          name={c.champion}
          rate={c.rate}
          drag={{ name: c.champion }}
        />
      ))

  // a row with no tile is left out: a printed heading with nothing under it reads as a mistake
  const rowOf = (title: string, tiles: ReactNode[]) =>
    tiles.length > 0 ? [{ title, children: <Tiles>{tiles}</Tiles> }] : []
  const planRows = [
    ...rowOf('They ban first', cells(s.first_bans, 'ban')),
    ...rowOf('They pick first', cells(s.first_picks, 'pick')),
    ...rowOf(`Banned against them by ${meta.opponent}`, cells(aimedAtYou, 'aimed')),
  ]

  const names = [
    ...new Set(
      [
        ...s.first_bans,
        ...s.first_picks,
        ...aimedAtYou,
        ...s.players.flatMap((p) => p.champions),
      ].map((c) => c.champion),
    ),
  ].sort()

  const sections: SectionDef[] = [
    {
      id: 'tendencies',
      title: 'Main calls',
      group: 'cover',
      render: () => <Tendencies items={items} />,
    },
    {
      id: 'lineup',
      title: 'The lineup',
      group: 'cover',
      render: () => (
        <div className="rp-block">
          <Ed k="title" text="The lineup" as="h2" className="rp-h2" />
          {s.players.length === 0 && (
            <Ed
              k="none"
              text="No lineup in this window."
              as="p"
              className="mt-3 text-muted-foreground"
            />
          )}
          <Tiles cols={5}>
            {s.players.map((p) => {
              const main = p.champions.find((c) => c.games.x > 0)
              return (
                <Tile
                  key={p.name}
                  k={p.name}
                  icon={main ? <Champ name={main.champion} /> : null}
                  label={p.role ? title(p.role) : 'Role n/a'}
                  name={p.name}
                  sub={main?.champion}
                  rate={main?.games}
                  drag={main && { name: main.champion }}
                />
              )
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
          {planRows.length > 0 ? (
            <Plan rows={planRows} />
          ) : (
            <Ed
              k="none"
              text="Too few games in this window for their bans and picks."
              as="p"
              className="mt-3 text-muted-foreground"
            />
          )}
        </Topic>
      ),
    },
  ]

  return (
    <ReportEditor
      game="lol"
      team={team}
      opponent={opponent ?? NOT_IN_DATA}
      window={window}
      sections={sections}
      pool={names.map((name) => ({ name, icon: <ChampionIcon name={name} size={32} /> }))}
      poolLabel="champions"
      board={board}
    >
      <Paper meta={meta} credit={CREDIT} app="Draftbook">
        <Cover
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
