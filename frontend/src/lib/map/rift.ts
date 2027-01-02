export type RiftSide = 'blue' | 'red'
type Lane = 'top' | 'mid' | 'bot'
export type Landmark = {
  kind: 'turret' | 'inhibitor' | 'nexus' | 'dragon' | 'baron' | 'buff' | 'camp' | 'scuttle'
  u: number
  v: number
  side?: RiftSide
  id?: string
}

type Spot = [x: number, y: number]

const riftUv = ([x, y]: Spot) => ({ u: (x + 120) / 14990, v: 1 - (y + 120) / 15100 })

type Base = Record<Lane, { turrets: Spot[]; inhibitor: Spot }> & { last: Spot[]; nexus: Spot }

const BASES: Record<RiftSide, Base> = {
  blue: {
    top: {
      turrets: [
        [981, 10441],
        [1512, 6699],
        [1169, 4287],
      ],
      inhibitor: [1171, 3571],
    },
    mid: {
      turrets: [
        [5846, 6396],
        [5048, 4812],
        [3651, 3696],
      ],
      inhibitor: [3203, 3208],
    },
    bot: {
      turrets: [
        [10504, 1029],
        [6919, 1483],
        [4281, 1253],
      ],
      inhibitor: [3452, 1236],
    },
    last: [
      [1748, 2270],
      [2177, 1807],
    ],
    nexus: [1551, 1659],
  },
  red: {
    top: {
      turrets: [
        [4318, 13875],
        [7943, 13411],
        [10481, 13650],
      ],
      inhibitor: [11261, 13676],
    },
    mid: {
      turrets: [
        [8955, 8510],
        [9767, 10113],
        [11134, 11207],
      ],
      inhibitor: [11598, 11667],
    },
    bot: {
      turrets: [
        [13866, 4505],
        [13327, 8226],
        [13624, 10572],
      ],
      inhibitor: [13604, 11316],
    },
    last: [
      [13052, 12612],
      [12611, 13084],
    ],
    nexus: [13142, 12964],
  },
}

const LANES: readonly Lane[] = ['top', 'mid', 'bot']

export const PITS: readonly Landmark[] = [
  { kind: 'dragon', ...riftUv([9866, 4414]) },
  { kind: 'baron', ...riftUv([5007, 10471]) },
]

const camp = (kind: Landmark['kind'], id: string, spot: Spot): Landmark => ({
  kind,
  id,
  ...riftUv(spot),
})

export const CAMPS: readonly Landmark[] = [
  camp('buff', 'Blue buff', [3821, 7901]),
  camp('camp', 'Gromp', [2110, 8450]),
  camp('camp', 'Wolves', [3780, 6443]),
  camp('camp', 'Raptors', [6823, 5508]),
  camp('buff', 'Red buff', [7765, 4019]),
  camp('camp', 'Krugs', [8482, 2705]),
  camp('buff', 'Blue buff', [11031, 6990]),
  camp('camp', 'Gromp', [12671, 6306]),
  camp('camp', 'Wolves', [11008, 8387]),
  camp('camp', 'Raptors', [7986, 9471]),
  camp('buff', 'Red buff', [7101, 10900]),
  camp('camp', 'Krugs', [6317, 12146]),
  camp('scuttle', 'Scuttle crab', [10500, 5170]),
  camp('scuttle', 'Scuttle crab', [4400, 9600]),
]

export const STRUCTURES: readonly Landmark[] = (['blue', 'red'] as const).flatMap((side) => {
  const b = BASES[side]
  return [
    ...LANES.flatMap((lane): Landmark[] => [
      ...b[lane].turrets.map((p, i) => ({
        kind: 'turret' as const,
        side,
        id: `${lane}${i + 1}`,
        ...riftUv(p),
      })),
      { kind: 'inhibitor', side, id: lane, ...riftUv(b[lane].inhibitor) },
    ]),
    ...b.last.map((p) => ({ kind: 'turret' as const, side, ...riftUv(p) })),
    { kind: 'nexus' as const, side, ...riftUv(b.nexus) },
  ]
})

const TURRET = ['turret', 'inner turret', 'inhibitor turret']

const saidOf = ({ kind, id, side, u, v }: Landmark) => {
  if (kind === 'baron') return 'Baron'
  if (kind === 'dragon') return 'Dragon'
  if (kind === 'scuttle') return u > v ? 'Bottom river' : 'Top river'
  const whose = (side ? side === 'blue' : u < v) ? 'Their' : 'Enemy'
  if (kind === 'buff' || kind === 'camp') return `${whose} ${id!.toLowerCase()}`
  if (kind === 'nexus' || !id) return `${whose} base`
  if (kind === 'inhibitor') return `${whose} ${id} inhibitor`
  return `${whose} ${id.slice(0, -1)} ${TURRET[Number(id.slice(-1)) - 1]}`
}

const LANDMARKS = [...PITS, ...CAMPS, ...STRUCTURES]

export function landmarkAt(u: number, v: number) {
  const far = (l: Landmark) => Math.hypot(l.u - u, l.v - v)
  return saidOf(LANDMARKS.reduce((a, b) => (far(b) < far(a) ? b : a)))
}
