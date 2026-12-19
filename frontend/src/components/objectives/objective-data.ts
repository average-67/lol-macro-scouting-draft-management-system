export const FIRST = {
  tower: 'turret',
  herald: 'herald',
  dragon: 'dragon',
  blood: 'blood',
  grubs: 'grubs',
} as const

export const TURRET = (t: string) =>
  `${t.slice(0, -1) === 'bot' ? 'Bot' : t.startsWith('top') ? 'Top' : 'Mid'} lane, ${['outer', 'inner', 'inhibitor'][Number(t.slice(-1)) - 1]} turret`
