import { type ObjectivesOut, useObjectives } from '@/api/generated'
import { Holds } from '@/components/shared/cards/holds'
import { type GapItem, GapList } from '@/components/shared/charts/gap-list'
import { Block } from '@/components/shared/layout/block'
import { type MacroLine, macroLines } from '@/components/objectives/objective-data'
import { usePageSearch, useRouteTeam } from '@/hooks/data/use-teams'
import { ok } from '@/lib/query/api'
import { isSmall } from '@/lib/stats/shapes'
import { sampleText } from '@/lib/text/format'

export function useVision() {
  const { window, side } = usePageSearch()
  return ok(useObjectives(useRouteTeam() ?? '', { window, side }).data)
}

function gapOf(l: MacroLine): GapItem[] {
  if (l.team === null) return []
  return [
    {
      key: l.name,
      label: l.name,
      badge: <Holds kind={l.kind} />,
      value: l.team,
      league: l.league,
      text: l.fmt(l.team),
      leagueText: l.league === null ? undefined : l.fmt(l.league),
      games: sampleText(l.games),
      small: isSmall(l.games),
      tip: { title: l.name, count: sampleText(l.games), few: isSmall(l.games) },
    },
  ]
}

export function VisionFigures({ o }: { o: ObjectivesOut }) {
  const items = macroLines(o).flatMap(gapOf)
  if (items.length === 0) return null
  return (
    <Block
      mark="ward"
      title="Vision a minute"
      lead="Right of the line: more than the league."
      sub="Their average against the league's, all wards counted."
    >
      <GapList items={items} />
    </Block>
  )
}
