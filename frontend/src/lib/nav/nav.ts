import { Swords } from 'lucide-react'
import { searchFor, type PageSearch } from './page-search'

const START = '/teams/$team'
const PAGES = [
  'draft',
  'players',
  'jungle',
  'objectives',
  'maps',
  'economy',
  'matchup',
  'report',
] as const
export type PageName = (typeof PAGES)[number]

export const FALLBACK_TEAM = 'cloud9-kia'

export const isPage = (v: unknown): v is PageName =>
  typeof v === 'string' && (PAGES as readonly string[]).includes(v)

export const FEATURED = [
  {
    to: '/teams/$team/draft',
    label: 'Draft board',
    sub: 'Fearless draft organizer',
    icon: Swords,
  },
] as const
export const NAV = [
  {
    group: 'Scout',
    items: [
      { to: START, label: 'Start' },
      { to: '/teams/$team/players', label: 'Players' },
      { to: '/teams/$team/jungle', label: 'Jungle' },
      { to: '/teams/$team/objectives', label: 'Objectives' },
      { to: '/teams/$team/maps', label: 'Vision and fights' },
      { to: '/teams/$team/economy', label: 'Economy' },
    ],
  },
  {
    group: 'Prepare',
    items: [
      { to: '/teams/$team/matchup', label: 'Head to head' },
      { to: '/teams/$team/report', label: 'Match report' },
    ],
  },
  {
    group: 'Other',
    items: [
      { to: '/accuracy', label: 'Accuracy' },
      { to: '/about', label: 'About' },
    ],
  },
] as const
export const TABS: readonly { to: string; label: string }[] = [
  ...FEATURED,
  ...NAV.flatMap((g) => [...g.items]),
]

export const UNSCOUTED = [
  { group: 'Other', items: [{ to: '/teams', label: 'Choose team' }, ...NAV[2].items] },
] as const

export const teamFromPath = (path: string) => path.match(/^(?:\/api)?\/teams\/([^/]+)/)?.[1]

export const pageOf = (pathname: string) => {
  const leaf = pathname.match(/^\/teams\/[^/]+\/([^/]+)\/?$/)?.[1]
  return isPage(leaf) ? leaf : undefined
}

export const teamTarget = (
  team: string,
  page?: PageName,
  search: Record<string, unknown> = {},
) => ({
  to: (page ? `/teams/$team/${page}` : START) as typeof START,
  params: { team },
  search: search as PageSearch,
})

export const chooseTarget = (page?: PageName, search: Record<string, unknown> = {}) => ({
  to: '/teams' as const,
  search: { ...search, ...(page ? { from: `/${page}` } : {}) } as PageSearch,
})

export const pickTarget = (
  team: string,
  page: PageName | undefined,
  { window: _window, vs, ...rest }: Record<string, unknown>,
) => teamTarget(team, page, searchFor(page, vs === team ? rest : { ...rest, vs }))
