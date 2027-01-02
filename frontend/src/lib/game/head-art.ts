import type { Picture } from '@/lib/app/head-picture'

const art = (kind: 'loading' | 'centered' | 'tiles', icon: string) =>
  `https://ddragon.leagueoflegends.com/cdn/img/champion/${kind}/${icon}_0.jpg`

const named = (icon: string) => (icon === 'Fiddlesticks' ? 'FiddleSticks' : icon)

export const splashOf = (icon: string) => art('centered', named(icon))

export const sliceOf = (icon: string) => art('loading', icon)

export const tileOf = (icon: string) => art('tiles', named(icon))

export const COLLAGE = ['Ahri', 'Jinx', 'Yasuo', 'LeeSin', 'Thresh', 'Orianna', 'Aatrox']

export const picturesOf = (icon: string): Picture[] => [
  { image: splashOf(icon), size: 'max(48%, 35rem) auto', at: 'right 14%' },
]
