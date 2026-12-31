import { Side } from '@/api/generated'

export const NOT_DRAWN: readonly string[] = ['Columns', 'Mirror', 'SplitRing']
export const KIND_USES: readonly string[] = []

const played = (game_number: number, won: boolean, side: Side, picks: string[]) => ({
  game_number,
  won,
  side,
  first_pick: side === Side.blue,
  picks,
  steps: [],
})
export const MET = [
  [
    played(1, true, Side.blue, ['Ahri', 'Vi', 'Rell']),
    played(2, false, Side.red, ['Azir', 'Vi', 'Jinx']),
    played(3, true, Side.blue, ['Ahri', 'Rell', 'Jinx']),
  ],
  [
    played(1, false, Side.red, ['Vi', 'Azir', 'Rell']),
    played(2, false, Side.blue, ['Ahri', 'Jinx', 'Rell']),
  ],
]
