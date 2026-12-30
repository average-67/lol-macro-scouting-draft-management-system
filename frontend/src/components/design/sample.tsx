import type { ReactNode } from 'react'
import { ChampionIcon, LoadingArt, MAP_IMAGE, TileArt } from '@/components/shared/champion-icon'
import { itemImage } from '@/lib/game/ddragon'
import type { GlyphName } from '@/lib/game/glyphs'
import { splashOf } from '@/lib/game/head-art'

/** Examples for `/design`: real champions, made-up numbers. */
export const UNIT = 'games'
export const MARKS = ['sword', 'crown', 'dragon', 'gold'] as const satisfies GlyphName[]

export const picture = (name: string, size: number, className?: string): ReactNode => (
  <ChampionIcon name={name} size={size} className={className} />
)
export const photo = (name: string): ReactNode => (
  <LoadingArt
    name={name}
    className="absolute inset-0 -z-10 size-full object-cover object-[50%_18%]"
  />
)
export const ROWS = [
  { name: 'Ahri', own: [31, 48], other: [22, 51] },
  { name: 'Jinx', own: [24, 48], other: [30, 51] },
  { name: 'Vi', own: [19, 48], other: [12, 51] },
  { name: 'Azir', own: [12, 48], other: [27, 51] },
  { name: 'Rell', own: [9, 48], other: [6, 51] },
] as const
export const SIDES = ['Blue', 'Red'] as const
export const WHO = {
  name: 'Ahri',
  role: 'Mid',
  rows: [
    { name: 'Kills a game', value: '3.4' },
    { name: 'Deaths a game', value: '2.1' },
    { name: 'Assists a game', value: '6.0' },
  ],
  player: 'Kestrel',
  gear: {
    name: 'Infinity Edge',
    counted: 'First finished item',
    unit: 'games',
    picture: <img src={itemImage(3031)} alt="" className="size-9 rounded-md" />,
  },
  place: {
    name: "Summoner's Rift",
    picture: <img src={MAP_IMAGE} alt="" className="size-9 rounded-md object-cover" />,
  },
}
export const HERO = {
  name: 'Ahri',
  ground: splashOf('Ahri'),
  figure: undefined,
  beside: ['Jinx', 'Azir'].map((name) => ({ title: name, art: <TileArt name={name} /> })),
}
