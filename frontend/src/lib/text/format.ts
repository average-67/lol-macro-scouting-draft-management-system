/** Game clock in seconds as m:ss; a dash when the API has none. */
export const clock = (seconds: number | null | undefined) =>
  seconds == null
    ? '—'
    : `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, '0')}`

export const capitalise = (a: string) => a.replace(/^./, (c) => c.toUpperCase())
