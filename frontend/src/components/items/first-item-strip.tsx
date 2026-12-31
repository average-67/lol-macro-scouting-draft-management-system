import type { PlayerItems } from '@/api/generated'
import { useLineup } from '@/hooks/data/use-lineup'
import { BarList } from '@/components/shared/charts/bars'
import { Holds } from '@/components/shared/cards/holds'
import { Note, SubHead } from '@/components/shared/layout/block'
import { PlayerFlag } from '@/components/shared/pictures/player-flag'
import { Against } from '@/components/shared/layout/row'
import { TimeDots } from '@/components/shared/charts/time-dots'
import { isSmall, live, percentText } from '@/lib/stats/shapes'
import { clock, sampleText, capitalise } from '@/lib/text/format'

const MARKS = [
  { key: 'player', name: 'Player', look: 'bg-bar' },
  { key: 'league', name: 'League', look: 'bg-muted-foreground' },
]

const nameOf = (p: PlayerItems) => (
  <span className="font-medium">
    <PlayerFlag handle={p.name} />
    {p.name}
  </span>
)

export function FirstItemStrip({ players }: { players: PlayerItems[] }) {
  const { player } = useLineup()
  const timed = players.filter((p) => p.first_item_clock_s !== null)
  if (timed.length === 0) return <Note>Too few games to time a first item.</Note>
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-(--g) @3xl:grid-cols-2">
      <div className="min-w-0 [--label:6.5rem]">
        <TimeDots
          label="First item times"
          format={clock}
          few="games"
          marks={MARKS}
          rows={timed.map((p) => ({
            key: `${p.role}-${p.name}`,
            group: p.role,
            label: nameOf(p),
            link: player(p.name),
            note: capitalise(p.role),
            value: (
              <Against
                text={clock(p.first_item_clock_s)}
                league={clock(p.league_first_item_clock_s)}
                sample={sampleText(p.first_item_games)}
                few={isSmall(p.first_item_games)}
              />
            ),
            dots: [
              { key: 'league', seconds: p.league_first_item_clock_s },
              { key: 'player', seconds: p.first_item_clock_s },
            ],
            few: isSmall(p.first_item_games),
            tip: sampleText(p.first_item_games),
          }))}
        />
      </div>
      <div className="min-w-0">
        <SubHead>
          Done by 12:00 <Holds kind="first_item_by_12" />
        </SubHead>
        <BarList
          unit="games"
          items={timed.map((p) => ({
            key: `${p.role}-${p.name}`,
            group: p.role,
            label: nameOf(p),
            link: player(p.name),
            name: `${p.name}: done by 12:00`,
            note: capitalise(p.role),
            text: (
              <Against
                text={percentText(p.first_item_by_12)}
                league={
                  live(p.league_first_item_by_12)
                    ? percentText(p.league_first_item_by_12)
                    : undefined
                }
                few={isSmall(p.first_item_by_12)}
              />
            ),
            share: p.first_item_by_12,
            ref: p.league_first_item_by_12,
          }))}
        />
      </div>
    </div>
  )
}
