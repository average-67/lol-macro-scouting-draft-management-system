import type { Marker } from '@/api/generated'

/** What was new for the team, by the day of its first game after the change: "patch 16.14, first game of Loki". */
export function changesByDay(markers: Marker[]) {
  const line = (day: string) => {
    const named = (kind: Marker['kind']) => [
      ...new Set(
        markers.filter((m) => m.date_key === day && m.kind === kind).map((m) => m.value.trim()),
      ),
    ]
    const players = named('roster')
    return [
      ...named('patch').map((p) => `patch ${p}`),
      ...(players.length > 0 ? [`first game of ${players.join(', ')}`] : []),
    ].join(', ')
  }
  return Object.fromEntries(markers.map((m) => [m.date_key, line(m.date_key)]))
}
