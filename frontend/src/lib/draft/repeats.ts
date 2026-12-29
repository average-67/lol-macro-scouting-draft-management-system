import type { HabitsOut } from '@/api/generated'

export const topRepeats = (h: HabitsOut, kind: HabitsOut['repeats'][number]['kind']) =>
  h.repeats.filter((r) => r.kind === kind).slice(0, 3)
