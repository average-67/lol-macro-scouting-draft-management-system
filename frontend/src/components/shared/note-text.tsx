import type { Note, NoteCode } from '@/api/generated'

const NOTES: Record<NoteCode, (v: NonNullable<Note['values']>) => string> = {
  context: (v) => `Measured over ${v.first_season} to ${v.last_season} games.`,
  vision: () =>
    'Vision score per minute carries over from one event to the next only weakly once team strength is taken out, and teams sit close to the league on it.',
  strength: () =>
    'Gold lead at 15:00, dragon share and baron share mostly follow how strong a team is: once its win rate is taken out, they barely carry over to its next event.',
  wards_cleared: () =>
    'Wards cleared per minute carries over from one event to the next only weakly once team strength is taken out, and teams sit close to the league on it.',
  lists_chosen: (v) =>
    `List lengths were chosen on ${v.season} games from month ${v.from_month} to ${v.to_month}, then tested on later games.`,
}

export const noteText = (n: Note) => NOTES[n.code](n.values ?? {})
