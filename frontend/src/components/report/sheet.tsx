import type { SheetOut } from '@/api/generated'
import { useChampions } from '@/api/generated'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { useTeamOption } from '@/hooks/use-teams'
import { usePlanExtras } from '@/hooks/use-plan-extras'
import { APP } from '@/lib/game/app'
import { CREDIT } from '@/lib/text/notices'
import { dataLine, planData, type PlanData } from '@/lib/report/adapters'
import { NOT_IN_DATA } from '@/lib/nav/carry'
import { type Meta, Cover, Paper } from './report'
import { BLOCKS } from './blocks'
import { CsvButton } from './csv-button'
import { ResetButton } from './reset-button'
import { type BoardDef, ReportEditor, type SectionDef, Sections } from './report-editor'
import { gamesLabel } from '@/lib/text/format'

function Splash({ name }: { name?: string }) {
  const { data } = useChampions({ query: { staleTime: Infinity } })
  const id = name && data?.status === 200 ? data.data.find((c) => c.name === name)?.icon : undefined
  return id ? (
    <img src={`https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${id}_0.jpg`} alt="" />
  ) : null
}

const Champ = ({ name }: { name: string }) => <ChampionIcon name={name} size={44} />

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

const poolNames = (s: SheetOut) =>
  [
    ...new Set(
      [...s.first_bans, ...s.first_picks, ...s.players.flatMap((p) => p.champions)]
        .map((c) => c.champion)
        .concat(s.our_bans.map((b) => b.subject)),
    ),
  ].sort()

const sectionsOf = (d: PlanData): SectionDef[] =>
  BLOCKS.map((b) => ({ id: b.id, title: b.title, group: b.group, render: () => b.render(d) }))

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
  const extra = usePlanExtras(team, opponent, s.window.key)
  const data = planData(s, meta.opponent, !!opponent, extra, { team, opponent })
  const line = dataLine()
  const games = Math.max(0, ...s.players.map((p) => p.played.total))
  const meetings = s.our_bans[0]?.rate.total ?? 0
  const sections = sectionsOf(data)
  const hero = data.calls.find((c) => c.champion)?.champion
  const known = Object.fromEntries(
    BLOCKS.map((b) => [b.id, { title: b.title, rows: b.rows(data) }]),
  )
  return (
    <ReportEditor
      game="lol"
      team={team}
      opponent={opponent ?? NOT_IN_DATA}
      window={window}
      sections={sections}
      pool={poolNames(s).map((name) => ({
        name,
        icon: <ChampionIcon name={name} size={32} />,
      }))}
      poolLabel="champions"
      board={board}
    >
      <div className="no-print mt-2 mb-4 flex flex-wrap gap-2">
        <CsvButton known={known} team={team} opponent={opponent} />
        <ResetButton />
      </div>
      <Paper meta={meta} credit={line ? `${CREDIT} ${line}.` : CREDIT} app={APP.name}>
        <Cover
          team={meta.team}
          forTeam={meta.opponent}
          tag={tag}
          forTag={forTag}
          hero={<Splash name={hero} />}
          facts={[
            { label: 'Window', value: meta.window },
            { label: 'Games analysed', value: gamesLabel(games) },
            ...(opponent ? [{ label: 'Meetings with you', value: gamesLabel(meetings) }] : []),
          ]}
        >
          <Sections group="cover" />
        </Cover>
        <Sections group="later" />
      </Paper>
    </ReportEditor>
  )
}
