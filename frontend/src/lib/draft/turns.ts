import type {
  HistoryGame,
  HistorySeries,
  HistoryStep,
  ReplayOut,
  ReplayStep,
} from '@/api/generated'
import type { Turn } from '@/lib/forecast/score'

export type DraftTurn = Turn & {
  game: number
  step: HistoryStep
  before: HistoryStep[]
  call: ReplayStep
}

const picks = (g: HistoryGame) =>
  g.steps.flatMap((s) => (s.kind === 'pick' && s.champion ? [s.champion] : []))

export const draftTurns = (r: ReplayOut, series: HistorySeries): DraftTurn[] =>
  r.games.flatMap((g) => {
    const steps = series.games.find((x) => x.game_number === g.game_number)?.steps ?? []
    return g.steps.flatMap((s) => {
      const step = steps.find((x) => x.step === s.step)
      if (!step?.champion || s.hit === null) return []
      return [
        {
          id: `${g.game_number}|${s.step}`,
          game: g.game_number,
          taken: [step.champion],
          list: s.shown,
          group: step.kind === 'ban' ? `${g.game_number} ${step.step < 7 ? 1 : 2}` : undefined,
          call: s,
          step,
          before: steps.filter((x) => x.step < s.step),
        },
      ]
    })
  })

export function goneBefore(series: HistorySeries, turn: DraftTurn) {
  const gone = new Map<string, string>()
  const all = series.games.flatMap(picks)
  if (new Set(all).size === all.length)
    for (const c of series.games.filter((g) => g.game_number < turn.game).flatMap(picks))
      gone.set(c, 'Locked by Fearless')
  for (const s of turn.before)
    if (s.champion)
      gone.set(s.champion, s.kind === 'pick' ? 'Picked this game' : 'Banned this game')
  return gone
}
