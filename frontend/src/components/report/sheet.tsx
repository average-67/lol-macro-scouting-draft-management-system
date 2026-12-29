import { once } from '@/lib/query/query'
import type { SheetOut } from '@/api/generated'
import { useChampions } from '@/api/generated'
import { usePlanExtras } from '@/hooks/use-plan-extras'
import { useLinks } from '@/hooks/use-links'
import { useTeamOption } from '@/hooks/use-teams'
import { APP } from '@/lib/game/app'
import { NOT_IN_DATA } from '@/lib/nav/carry'
import { ok } from '@/lib/query/api'
import { planData } from '@/lib/report/adapters'
import { dataLine } from '@/lib/report/lines'
import { unitCount } from '@/lib/text/units'
import { CREDIT } from '@/lib/text/notices'
import { type Meta, Cover, Paper } from './report'
import { ReportEditor, Sections } from './report-editor'
import { championPool, MAP_CHOICES, sheetBoard } from './sheet-model'
import { BLOCKS, LAYOUTS } from './sheet-sections'
import { SheetActions } from './sheet-actions'
import { SheetColours } from './sheet-theme'

type SheetProps = {
  s: SheetOut
  meta: Meta
  team: string
  opponent?: string
  window?: string
}

export function Sheet({ s, meta, team, opponent, window }: SheetProps) {
  const links = useLinks()
  const champions = ok(useChampions(once).data) ?? []
  const tag = useTeamOption(team)?.tag
  const forTag = useTeamOption(opponent)?.tag
  const extra = usePlanExtras(team, opponent, s.window.key)
  const data = planData(s, meta.opponent ?? '', !!opponent, extra, { team, opponent })
  const games = Math.max(0, ...s.players.map((p) => p.played.total))
  const meetings = s.team_bans[0]?.rate.total ?? 0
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
      pool={championPool(s, links)}
      poolLabel="champions"
      board={sheetBoard(champions, links)}
      maps={MAP_CHOICES}
    >
      <SheetColours>
        <SheetActions known={known} layouts={LAYOUTS} team={team} opponent={opponent} />
        <Paper meta={meta} credit={CREDIT} app={APP.name} line={dataLine()}>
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
              { label: 'Games analysed', value: unitCount(games) },
              ...(opponent ? [{ label: 'Meetings with you', value: unitCount(meetings) }] : []),
            ]}
          >
            <Sections />
          </Cover>
        </Paper>
      </SheetColours>
    </ReportEditor>
  )
}
