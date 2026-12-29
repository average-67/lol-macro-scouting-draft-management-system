import type { FirstSide } from '@/api/generated'
import { FilterBy } from '@/components/filters/page-filters'
import { BarList } from '@/components/shared/bars'
import { Block } from '@/components/shared/layout'
import { Legend, Mark } from '@/components/shared/legend'
import { useTeamName } from '@/hooks/use-teams'
import { isSmall, pct, shareText } from '@/lib/stats/shapes'
import { againstLine } from '@/lib/stats/tip'

type Row = { name: string; side: Pick<FirstSide, 'took' | 'league'> }

function item({ name, side }: Row) {
  const lg = side.league
  const title = name.replace('the first ', 'First ')
  return {
    key: name,
    name: title,
    label: (
      <>
        {title}
        {lg && (
          <span className="sr-only">
            League blue {shareText(lg.blue)}, red {shareText(lg.red)}
          </span>
        )}
      </>
    ),
    share: side.took,
    lines: lg
      ? [
          { at: pct(lg.blue), look: 'bg-rift-blue' },
          { at: pct(lg.red), look: 'bg-rift-red' },
        ]
      : [],
    hint: [
      againstLine(side.took, lg && pct(lg.blue), 'the league on blue side'),
      againstLine(side.took, lg && pct(lg.red), 'the league on red side'),
    ]
      .filter(Boolean)
      .join('\n'),
  }
}

export function FirstsBySide({ firsts }: { firsts: Row[] }) {
  const team = useTeamName()
  const few = firsts.some(({ side }) => side.took.total > 0 && isSmall(side.took))
  return (
    <Block
      className="mt-(--g)"
      mark="dragon"
      title="Do they take the first objectives for their side?"
      lead="Bar: them. The lines: the league on blue and on red side."
      sub="Games they took it first, out of the games where one fell."
    >
      <Legend
        few={few && 'games'}
        items={[
          { name: team, look: 'bg-bar' },
          {
            name: (
              <>
                League on{' '}
                <FilterBy param="side" value="blue" name="blue side">
                  blue
                </FilterBy>
              </>
            ),
            look: 'bg-rift-blue',
            mark: Mark.line,
          },
          {
            name: (
              <>
                League on{' '}
                <FilterBy param="side" value="red" name="red side">
                  red
                </FilterBy>
              </>
            ),
            look: 'bg-rift-red',
            mark: Mark.line,
          },
        ]}
      />
      <BarList unit="games" items={firsts.map(item)} />
    </Block>
  )
}
