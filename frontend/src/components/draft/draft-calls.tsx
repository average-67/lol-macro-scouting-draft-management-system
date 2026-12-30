import type { BucketRow } from '@/api/generated'
import { Table } from '@/components/ui/table'
import { ChampionIcon } from '../shared/champion-icon'
import { ChampionName } from '../shared/names'
import { Legend } from '../shared/legend'
import { Counts, NAME_CELL, useBeside } from '../shared/pair-counts'
import {
  isFaded,
  isSmall,
  leagueOf,
  live,
  pct,
  percentText,
  rankOf,
  solid,
  wholePercent,
  xOfN,
} from '@/lib/stats/shapes'
import { tipOn } from '@/lib/app/tips'
import type { TipCard } from '@/lib/stats/tip'
import { seriesCard } from '@/lib/stats/tip-cards'
import { unitCount } from '@/lib/text/units'
import { cn } from '@/lib/utils'

/** Their top champion in game 1 and games 3 to 5, over the games where it was still open. Under 8 of those: left out. */
export function fearlessSentence(rows: BucketRow[]) {
  const said = [0, 2, 3, 4].flatMap((g) => {
    const top = rows
      .filter((r) => solid(r.team[g]))
      .sort((a, b) => rankOf(b.team[g]) - rankOf(a.team[g]))[0]
    if (!top) return []
    const { count, total } = top.team[g]
    return [`${top.champion} in game ${g + 1} (${count}/${total} games where it was open)`]
  })
  return said.length ? `Their most picked or banned champion: ${said.join(', ')}.` : ''
}

const GAMES = [1, 2, 3, 4, 5]

function takenCards(row: BucketRow, games: number[]): TipCard[] {
  const points = games.map((g) => {
    const own = row.team[g - 1]
    return live(own)
      ? {
          name: `Game ${g}`,
          value: pct(own),
          text: percentText(own),
          few: isSmall(own),
        }
      : { name: `Game ${g}`, value: null, text: 'not open' }
  })
  const league = games.map((g) => leagueOf(row.league[g - 1]) ?? null)
  return games.map((g, i) => {
    const own = row.team[g - 1]
    const card = seriesCard(`${row.champion}, game ${g}`, points, i, {
      sub: live(own) ? 'Taken when open' : 'Not open in this window',
      count: live(own) ? xOfN(own) : undefined,
      league,
      text: wholePercent,
      top: 100,
    })
    const theirs = row.league[g - 1]
    return {
      ...card,
      league: card.league && {
        ...card.league,
        count: unitCount(theirs!.total),
      },
      foot: [],
    }
  })
}

type FearlessStripProps = { rows: BucketRow[]; of?: string }

export function FearlessStrip({ rows, of }: FearlessStripProps) {
  const beside = useBeside()
  const games = GAMES.filter((g) => rows.some((r) => live(r.team[g - 1])))
  const few = rows.some((r) => r.team.some(isFaded))
  return (
    <>
      <Legend
        items={[
          { name: 'Taken', look: 'bg-chart-1' },
          { name: 'Not taken', look: 'bg-chart-2' },
        ]}
        few={few && 'games'}
      >
        <span className="ml-auto">Number of games</span>
      </Legend>
      <Table label="Taken when open, by game of the series">
        <thead>
          <tr>
            <th scope="col" className={cn(NAME_CELL, '@3xl:w-40')}>
              Champion
            </th>
            {games.map((g) => (
              <th key={g} scope="col" className={cn('px-2 last:pr-9', beside && 'nth-2:pl-9')}>
                Game {g}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const cards = takenCards(row, games)
            return (
              <tr key={row.champion}>
                <th scope="row" className={cn(NAME_CELL, 'border-t')}>
                  <span className="flex items-center gap-2 @md:gap-3">
                    <ChampionIcon name={row.champion} size={32} className="rounded-full" />
                    <ChampionName name={row.champion} of={of} />
                  </span>
                </th>
                {games.map((g, i) => {
                  const own = row.team[g - 1]
                  return (
                    <td
                      key={g}
                      tabIndex={0}
                      {...tipOn<HTMLTableCellElement>(cards[i])}
                      className={cn(
                        'group/pair h-14 border-t px-0.5 last:pr-9 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
                        beside && 'nth-2:pl-9',
                      )}
                    >
                      {live(own) ? (
                        <Counts
                          left={own}
                          right={{
                            count: own.total - own.count,
                            total: own.total,
                          }}
                          beside={beside}
                          narrow
                          always
                        />
                      ) : (
                        <span className="text-faint">—</span>
                      )}
                    </td>
                  )
                })}
              </tr>
            )
          })}
        </tbody>
      </Table>
    </>
  )
}
