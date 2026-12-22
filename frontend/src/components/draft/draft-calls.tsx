import type { BucketRow } from '@/api/generated'
import { ChampionIcon } from '../shared/champion-icon'
import { gamesLabel } from '@/lib/text/format'
import { percent } from '@/lib/stats/count'
import { solid, isSmall, rankOf } from '@/lib/stats/shapes'

/**
 * One plain sentence on the shift from game 1 to games 3-5. The games that reached game g are read as the largest `n`
 * in that column (a lower bound: each row leaves out games where its champion was locked); under 8 there is no verdict.
 */
export function fearlessSentence(rows: BucketRow[]) {
  const games = (g: number) => Math.max(0, ...rows.map((r) => r.team[g]?.total ?? 0))
  const top = (g: number) =>
    rows.filter((r) => solid(r.team[g])).sort((a, b) => rankOf(b.team[g]) - rankOf(a.team[g]))[0]
  const said = [0, 2, 3, 4].flatMap((g) => {
    const r = top(g)
    return r
      ? [
          `${r.champion} in game ${g + 1} (${percent(r.team[g])}%, ${r.team[g].count}/${r.team[g].total} games)`,
        ]
      : []
  })
  const few = [2, 3, 4]
    .filter((g) => games(g) > 0 && games(g) < 8)
    .map((g) => `${gamesLabel(games(g))} in game ${g + 1}`)
  return [
    said.length ? `Their most picked or banned champion: ${said.join(', ')}.` : '',
    few.length ? `Only ${few.join(' and ')}: too few for a verdict.` : '',
  ]
    .filter(Boolean)
    .join(' ')
}

/** Game 1 to 5 as five small cells per champion: shade is the share, the text is x/n; hover for the sentence. */
export function FearlessStrip({ rows }: { rows: BucketRow[] }) {
  return (
    <div className="space-y-1.5">
      <div className="grid grid-cols-5 gap-1.5 text-center text-caption text-faint sm:grid-cols-[7.5rem_repeat(5,1fr)]">
        <span className="hidden sm:block" />
        {[1, 2, 3, 4, 5].map((g) => (
          <span key={g}>Game {g}</span>
        ))}
      </div>
      {rows.map((row) => (
        <div
          key={row.champion}
          className="grid grid-cols-5 items-center gap-1.5 sm:grid-cols-[7.5rem_repeat(5,1fr)]"
        >
          <span className="col-span-5 flex min-w-0 items-center gap-2 sm:col-span-1">
            <ChampionIcon name={row.champion} size={24} />
            <span className="truncate">{row.champion}</span>
          </span>
          {row.team.map((r, i) => {
            const empty = r.total === 0
            return (
              <span
                key={i}
                title={
                  empty
                    ? 'Not open in this window'
                    : `Game ${i + 1}: ${row.champion} in ${r.count} of ${r.total} games${isSmall(r) ? ' (few games)' : ''}`
                }
                className="relative grid h-9 place-items-center overflow-hidden rounded-[4px] bg-track text-caption leading-tight tabular-nums"
              >
                {!empty && (
                  <span
                    className="absolute inset-0 bg-chart-1"
                    style={{ opacity: isSmall(r) ? 0.12 : 0.1 + 0.35 * (r.count / r.total) }}
                  />
                )}
                <span className="relative text-foreground">
                  {empty ? (
                    '—'
                  ) : (
                    <>
                      {!isSmall(r) && (
                        <>
                          {percent(r)}%<br />
                        </>
                      )}
                      {r.count}/{r.total}
                    </>
                  )}
                </span>
              </span>
            )
          })}
        </div>
      ))}
    </div>
  )
}
