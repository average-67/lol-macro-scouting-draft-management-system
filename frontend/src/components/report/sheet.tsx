import type { SheetOut } from '@/api/generated'
import { useChampions } from '@/api/generated'
import { ScopeMark } from '@/components/app/scope-mark'
import { usePlanExtras } from '@/hooks/use-plan-extras'
import { useTeamOption } from '@/hooks/use-teams'
import { APP } from '@/lib/game/app'
import { NOT_IN_DATA } from '@/lib/nav/carry'
import { ok } from '@/lib/query/api'
import { planData } from '@/lib/report/adapters'
import { dataLine } from '@/lib/report/lines'
import { gamesLabel } from '@/lib/text/format'
import { CREDIT } from '@/lib/text/notices'
import { CsvButton } from './csv-button'
import { type Meta, Cover, Paper } from './report'
import { ReportEditor, Sections } from './report-editor'
import { championPool, MAP_CHOICES, sheetBoard } from './sheet-model'
import { BLOCKS } from './sheet-sections'
import { SheetColours } from './sheet-theme'

type SheetProps = {
  s: SheetOut
  meta: Meta
  team: string
  opponent?: string
  window?: string
}

export function Sheet({ s, meta, team, opponent, window }: SheetProps) {
  const champions = ok(useChampions({ query: { staleTime: Infinity } }).data) ?? []
  const tag = useTeamOption(team)?.tag
  const forTag = useTeamOption(opponent)?.tag
  const extra = usePlanExtras(team, opponent, s.window.key)
  const data = planData(s, meta.opponent ?? '', !!opponent, extra, { team, opponent })
  const games = Math.max(0, ...s.players.map((p) => p.played.total))
  const meetings = s.our_bans[0]?.rate.total ?? 0
  const hero = champions.find((c) => c.name === data.calls.find((x) => x.champion)?.champion)?.icon
  const known = Object.fromEntries(
    BLOCKS.map((b) => [b.id, { title: b.title, rows: b.rows(data) }]),
  )
  return (
    <ReportEditor
      game="lol"
      team={team}
      opponent={opponent ?? NOT_IN_DATA}
      window={window}
      sections={BLOCKS.map(({ id, title, size, render }) => ({
        id,
        title,
        size,
        render: () => render(data),
      }))}
      pool={championPool(s)}
      poolLabel="champions"
      board={sheetBoard(champions)}
      maps={MAP_CHOICES}
    >
      <SheetColours>
        <CsvButton known={known} team={team} opponent={opponent} />
        <Paper meta={meta} credit={CREDIT} app={APP.name} line={dataLine()}>
          <p className="rp-sign">
            <ScopeMark size={28} />
            {APP.name}
          </p>
          <Cover
            team={meta.team}
            forTeam={meta.opponent}
            tag={tag}
            forTag={forTag}
            slug={team}
            forSlug={opponent}
            hero={
              hero && (
                <img
                  src={`https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${hero}_0.jpg`}
                  alt=""
                />
              )
            }
            facts={[
              { label: 'Window', value: meta.window },
              { label: 'Games analysed', value: gamesLabel(games) },
              ...(opponent ? [{ label: 'Meetings with you', value: gamesLabel(meetings) }] : []),
            ]}
          >
            <Sections />
          </Cover>
        </Paper>
      </SheetColours>
    </ReportEditor>
  )
}
