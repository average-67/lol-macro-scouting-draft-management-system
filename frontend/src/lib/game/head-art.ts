import type { CSSProperties } from 'react'

const art = (kind: 'loading' | 'splash', champion: string) =>
  `url(https://ddragon.leagueoflegends.com/cdn/img/champion/${kind}/${champion}_0.jpg)`

/** The banner with nothing chosen: one slice per champion. */
export const COLLAGE = ['Ahri', 'Jinx', 'Yasuo', 'LeeSin', 'Thresh', 'Orianna', 'Aatrox'].map((c) =>
  art('loading', c),
)

export const picturesOf = (icon: string): CSSProperties[] => [
  {
    backgroundImage: art('splash', icon),
    backgroundSize: 'max(62%, 640px) auto',
    backgroundPosition: 'right 18%',
  },
]
