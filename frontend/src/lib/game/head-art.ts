import type { Picture } from '@/lib/app/head-picture'

const art = (kind: 'loading' | 'splash' | 'tiles', icon: string) =>
  `https://ddragon.leagueoflegends.com/cdn/img/champion/${kind}/${icon}_0.jpg`

export const splashOf = (icon: string) => art('splash', icon)

export const sliceOf = (icon: string) => art('loading', icon)

/** The square picture at 380 px: the icon itself is only 128. Data Dragon spells one name another way here. */
export const tileOf = (icon: string) =>
  art('tiles', icon === 'Fiddlesticks' ? 'FiddleSticks' : icon)

/** The banner of a page without a team: one slice per champion. */
export const COLLAGE = ['Ahri', 'Jinx', 'Yasuo', 'LeeSin', 'Thresh', 'Orianna', 'Aatrox']

export const picturesOf = (icon: string): Picture[] => [
  { image: splashOf(icon), size: 'max(48%, 560px) auto', at: 'right 14%' },
]
