/** Game clock in seconds as m:ss; a dash when the API has none. */
export const clock = (seconds: number | null | undefined) => {
  if (seconds == null) return '—'
  const whole = Math.round(seconds)
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

/** "0:13 earlier" or "0:05 later" than the league, from the clocks as shown; nothing when one is missing. */
export const clockGap = (seconds: number | null | undefined, league: number | null | undefined) => {
  if (seconds == null || league == null) return undefined
  const gap = Math.round(seconds) - Math.round(league)
  if (gap === 0) return 'same as the league'
  return `${clock(Math.abs(gap))} ${gap < 0 ? 'earlier' : 'later'}`
}

export const capitalise = (a: string) => a.replace(/^./, (c) => c.toUpperCase())

/** "1 game", "12 games". */
export const gamesLabel = (n: number) => `${n} ${n === 1 ? 'game' : 'games'}`

/** The line under Objectives and Economy heads when only some games have in-game detail. */
export const detailNote = (detail: number, all: number) =>
  detail < all
    ? `${detail} of ${all} games have in-game detail; every figure below counts those.`
    : undefined
