import type { BucketRow, Rate } from '@/api/generated'
import { ChampionIcon } from '../shared/champion-icon'
import { percent, solid } from '@/lib/stats/rate'

// A verdict needs a solid rate and a real habit, not one game in five.
export const strong = (rate: Rate) => solid(rate) && percent(rate) >= 25

/**
 * One plain sentence on the shift from game 1 to games 3-5. The games that reached game g are read as the largest `n`
 * in that column (a lower bound: each row leaves out games where its champion was locked); under 8 there is no verdict.
 */
export function fearlessSentence(rows: BucketRow[]) {
  const games = (g: number) => Math.max(0, ...rows.map((r) => r.team[g]?.n ?? 0))
  const top = (g: number) =>
    rows
      .filter((r) => solid(r.team[g]))
      .sort((a, b) => b.team[g].x / b.team[g].n - a.team[g].x / a.team[g].n)[0]
  const said = [0, 2, 3, 4].flatMap((g) => {
    const r = top(g)
    return r
      ? [
          `${r.champion} in game ${g + 1} (${percent(r.team[g])}%, ${r.team[g].x}/${r.team[g].n} games)`,
        ]
      : []
  })
  const few = [2, 3, 4]
    .filter((g) => games(g) < 8)
    .map((g) =>
      games(g) === 0
        ? `none went to game ${g + 1}`
        : `${games(g)} ${games(g) === 1 ? 'game' : 'games'} went to game ${g + 1}`,
    )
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
      <div className="grid grid-cols-[7.5rem_repeat(5,1fr)] gap-1.5 text-center text-caption text-faint">
        <span />
        {[1, 2, 3, 4, 5].map((g) => (
          <span key={g}>Game {g}</span>
        ))}
      </div>
      {rows.map((row) => (
        <div
          key={row.champion}
          className="grid grid-cols-[7.5rem_repeat(5,1fr)] items-center gap-1.5"
        >
          <span className="flex min-w-0 items-center gap-2">
            <ChampionIcon name={row.champion} size={24} />
            <span className="truncate">{row.champion}</span>
          </span>
          {row.team.map((r, i) => {
            const empty = r.n === 0
            return (
              <span
                key={i}
                title={
                  empty
                    ? 'Not open in this window'
                    : `Game ${i + 1}: ${row.champion} in ${r.x} of ${r.n} games${r.thin ? ' (few games)' : ''}`
                }
                className="relative grid h-9 place-items-center overflow-hidden rounded-[4px] bg-track text-caption leading-tight tabular-nums"
              >
                {!empty && (
                  <span
                    className="absolute inset-0 bg-chart-1"
                    style={{ opacity: r.thin ? 0.12 : 0.1 + 0.35 * (r.x / r.n) }}
                  />
                )}
                <span className="relative text-foreground">
                  {empty ? (
                    '—'
                  ) : (
                    <>
                      {percent(r)}%<br />
                      {r.x}/{r.n}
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
