/** One change of the team's games: "patch 26.3 from 2026-04-02" or "new: Faker". */
export const markerText = (m: { kind: string; date_key: string; value: string }) =>
  m.kind === 'patch' ? `patch ${m.value} from ${m.date_key}` : `new: ${m.value}`

/** Game clock in seconds as m:ss; a dash when the API has none. */
export const clock = (seconds: number | null | undefined) => {
  if (seconds == null) return '—'
  const whole = Math.round(seconds)
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

export const capitalise = (a: string) => a.replace(/^./, (c) => c.toUpperCase())
