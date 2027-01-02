import { once } from '@/lib/query/query'
import type { SheetOut } from '@/api/generated'
import { useChampions } from '@/api/generated'
import { useForm } from '@/hooks/data/use-form'
import { usePlanExtras } from '@/hooks/data/use-plan-extras'
import { useLinks } from '@/hooks/address/use-links'
import { useTeamOption } from '@/hooks/data/use-teams'
import { APP } from '@/lib/game/app'
import { splashOf } from '@/lib/game/head-art'
import { ok } from '@/lib/query/api'
import { planData } from '@/lib/report/adapters'
import { dataLine } from '@/lib/report/lines'
import { countText } from '@/lib/stats/shapes'
import { unitCount } from '@/lib/text/units'
import { CREDIT } from '@/lib/text/notices'
import { type Meta, Cover, Paper } from '@/components/report/report'
import { ReportEditor, Sections } from '@/components/report/editor/report-editor'
import { championPool, MAP_CHOICES, sheetBoard } from './sheet-model'
import { BLOCKS, LAYOUTS } from './sheet-sections'
import { SheetActions } from './sheet-actions'
import { SheetColours } from './sheet-theme'

type SheetProps = {
  s: SheetOut
  meta: Meta
  team: string
  opponent: string
  window?: string
}

export function Sheet({ s, meta, team, opponent, window }: SheetProps) {
  const links = useLinks()
  const champions = ok(useChampions(once).data) ?? []
  const tag = useTeamOption(team)?.tag
  const forTag = useTeamOption(opponent)?.tag
  const extra = usePlanExtras(team, opponent, s.window.key)
  const data = planData(s, meta.opponent ?? '', extra, { team, opponent, tag: tag || meta.team })
  const form = [
    { name: tag || meta.team, won: useForm(team, window) },
    { name: forTag || (meta.opponent ?? ''), won: useForm(opponent, window) },
  ]
  const games = Math.max(0, ...s.players.map((p) => p.played.total))
  const meetings = s.team_bans[0]?.rate.total ?? 0
  const featured = [...data.keys, ...data.lineup].find((x) => x.champion)?.champion
  const hero = champions.find((c) => c.name === featured)?.icon
  const known = Object.fromEntries(
    BLOCKS.map((b) => [b.id, { title: b.title, rows: b.rows(data) }]),
  )
  return (
    <ReportEditor
      game="lol"
      team={team}
      opponent={opponent}
      window={window}
      sections={BLOCKS.map(({ id, title, size, render }) => ({
        id,
        title,
        size,
        render: () => render(data, { team, window }),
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
            form={form}
            hero={hero && <img src={splashOf(hero)} alt="" />}
            facts={[
              { label: 'Window', value: meta.window },
              { label: 'Games analysed', value: countText(games) },
              { label: 'Meetings with you', value: unitCount(meetings) },
            ]}
          >
            <Sections />
          </Cover>
        </Paper>
      </SheetColours>
    </ReportEditor>
  )
}
