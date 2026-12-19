import type { ReactNode } from 'react'
import type { ChampionCount, Rate, SheetOut } from '@/api/generated'
import { useChampions } from '@/api/generated'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { useTeamOption } from '@/hooks/use-teams'
import { CREDIT } from '@/lib/text/notices'
import { capitalise } from '@/lib/text/format'
import { NOT_IN_DATA } from '@/lib/teams/my-team'
import { percent, solid } from '@/lib/stats/rate'
import {
  type Meta,
  Cover,
  Paper,
  Plan,
  Tendencies,
  type Tendency,
  Tile,
  Tiles,
  Topic,
} from './report'
import { type BoardDef, Ed, ReportEditor, type SectionDef, Sections } from './report-editor'

// A tendency must be solid (published, n >= 8) and a real habit: at least 1 game in 5.
const habit = (r: Rate) => solid(r) && percent(r) >= 20

type Aimed = { champion: string; rate: Rate }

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

function useBoard(): BoardDef {
  const champions = useChampions({ query: { staleTime: Infinity } })
  return {
    title: 'Draft plan',
    noun: 'champion',
    rows: [...side('our'), ...side('their')],
    entity: (champions.data?.status === 200 ? champions.data.data : []).map((c) => ({
      name: c.name,
      icon: <Champ name={c.name} />,
    })),
  }
}

function firsts(s: SheetOut, aimedAtYou: Aimed[]) {
  const pool = s.players
    .flatMap((p) => p.champions.map((c) => ({ player: p.name, role: p.role, ...c })))
    .filter((c) => solid(c.games))
    .sort((a, b) => b.games.x / b.games.n - a.games.x / a.games.n)[0]
  return {
    ban: s.first_bans.find((c) => solid(c.rate)),
    pick: s.first_picks.find((c) => solid(c.rate)),
    aimed: aimedAtYou.find((c) => solid(c.rate)),
    pool,
  }
}

type Firsts = ReturnType<typeof firsts>

function tendencies({ ban, pick, aimed, pool }: Firsts, meta: Meta): Tendency[] {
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
  return items
}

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

const planRows = (s: SheetOut, aimedAtYou: Aimed[], meta: Meta) => [
  ...rowOf('They ban first', cells(s.first_bans, 'ban')),
  ...rowOf('They pick first', cells(s.first_picks, 'pick')),
  ...rowOf(`Banned against them by ${meta.opponent}`, cells(aimedAtYou, 'aimed')),
]

const poolNames = (s: SheetOut, aimedAtYou: Aimed[]) =>
  [
    ...new Set(
      [
        ...s.first_bans,
        ...s.first_picks,
        ...aimedAtYou,
        ...s.players.flatMap((p) => p.champions),
      ].map((c) => c.champion),
    ),
  ].sort()

function Lineup({ players }: { players: SheetOut['players'] }) {
  return (
    <div className="rp-block">
      <Ed k="title" text="The lineup" as="h2" className="rp-h2" />
      {players.length === 0 && (
        <Ed
          k="none"
          text="No lineup in this window."
          as="p"
          className="mt-3 text-muted-foreground"
        />
      )}
      <Tiles cols={5}>
        {players.map((p) => {
          const main = p.champions.find((c) => c.games.x > 0)
          return (
            <Tile
              key={p.name}
              k={p.name}
              icon={main ? <Champ name={main.champion} /> : null}
              label={p.role ? capitalise(p.role) : 'Role n/a'}
              name={p.name}
              sub={main?.champion}
              rate={main?.games}
              drag={main && { name: main.champion }}
            />
          )
        })}
      </Tiles>
    </div>
  )
}

function BansAndPicks({ rows }: { rows: ReturnType<typeof planRows> }) {
  return (
    <Topic page title="Bans and picks">
      {rows.length > 0 ? (
        <Plan rows={rows} />
      ) : (
        <Ed
          k="none"
          text="Too few games in this window for their bans and picks."
          as="p"
          className="mt-3 text-muted-foreground"
        />
      )}
    </Topic>
  )
}

const sectionsOf = (
  items: Tendency[],
  players: SheetOut['players'],
  rows: ReturnType<typeof planRows>,
): SectionDef[] => [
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
    render: () => <Lineup players={players} />,
  },
  {
    id: 'plan',
    title: 'Bans and picks',
    group: 'later',
    render: () => <BansAndPicks rows={rows} />,
  },
]

export function Sheet({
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
  const board = useBoard()
  const tag = useTeamOption(team)?.tag
  const forTag = useTeamOption(opponent)?.tag
  const aimedAtYou = opponent ? s.our_bans.map((b) => ({ champion: b.subject, rate: b.rate })) : []
  const games = Math.max(0, ...s.players.map((p) => p.played.n))
  const meetings = aimedAtYou[0]?.rate.n ?? 0
  const first = firsts(s, aimedAtYou)
  const sections = sectionsOf(tendencies(first, meta), s.players, planRows(s, aimedAtYou, meta))
  return (
    <ReportEditor
      game="lol"
      team={team}
      opponent={opponent ?? NOT_IN_DATA}
      window={window}
      sections={sections}
      pool={poolNames(s, aimedAtYou).map((name) => ({
        name,
        icon: <ChampionIcon name={name} size={32} />,
      }))}
      poolLabel="champions"
      board={board}
    >
      <Paper meta={meta} credit={CREDIT} app="Draftbook">
        <Cover
          team={meta.team}
          forTeam={meta.opponent}
          tag={tag}
          forTag={forTag}
          hero={<Splash name={first.ban?.champion ?? first.pick?.champion} />}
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
