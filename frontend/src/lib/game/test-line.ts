import { heldLine } from '@/lib/text/verdict'
import { capitalise } from '@/lib/text/format'

export const testUnit = (_unit?: string): string | undefined => undefined

export const testLine = (row: Parameters<typeof heldLine>[0], _unit?: string) =>
  capitalise(heldLine(row))
