import { FirstThing } from '@/api/generated'
import { Note } from '@/components/shared/layout'
import { Table } from '@/components/ui/table'
import { cn } from '@/lib/utils'
import { TeamName } from '@/components/shared/names'
import type { MatchPartProps } from './part'

const OBJECTIVE = {
  [FirstThing.blood]: 'First blood',
  [FirstThing.tower]: 'First tower',
  [FirstThing.herald]: 'First herald',
  [FirstThing.dragon]: 'First dragon',
  [FirstThing.grubs]: 'First grubs',
} as const

export function Timeline({ game, team }: MatchPartProps) {
  if (game.early.length === 0)
    return <Note>The first objectives of this game are not in the data.</Note>
  return (
    <Table label="First objectives">
      <thead>
        <tr>
          <th className="text-left">Objective</th>
          <th className="text-left">
            <TeamName slug={team} />
          </th>
        </tr>
      </thead>
      <tbody>
        {game.early.map((e) => (
          <tr key={e.first}>
            <td className="text-left">{OBJECTIVE[e.first]}</td>
            <td
              className={cn(
                'text-left',
                e.happened ? 'font-medium text-positive' : 'text-muted-foreground',
              )}
            >
              {e.happened ? 'Took it first' : 'Did not take it first'}
            </td>
          </tr>
        ))}
      </tbody>
    </Table>
  )
}
