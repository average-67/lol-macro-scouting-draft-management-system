import {
  ArrowLeftRight,
  Boxes,
  Castle,
  Coins,
  Eye,
  FileText,
  House,
  Search,
  Swords,
  Target,
  Trees,
  UserRound,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { searchFor, type PageSearch } from './page-search'

const START = '/teams/$team'
const PAGES = [
  'draft',
  'players',
  'champions',
  'items',
  'jungle',
  'objectives',
  'maps',
  'economy',
  'matchup',
  'forecast',
  'report',
  'match',
] as const
export type PageName = (typeof PAGES)[number]

export const isPage = (v: unknown): v is PageName =>
  typeof v === 'string' && (PAGES as readonly string[]).includes(v)

export const BANS_FIRST = 'bans-first'

export type Use = 'needs' | 'uses'
export const USES: Partial<Record<PageName | 'start', { vs: Use }>> = {
  draft: { vs: 'needs' },
  matchup: { vs: 'needs' },
  report: { vs: 'needs' },
}

export const tabOf = (to: string): PageName | 'start' | undefined =>
  /^\/teams\/[^/]+\/?$/.test(to) ? 'start' : pageOf(to)

const DRAFT = {
  to: '/teams/$team/draft',
  label: 'Draft',
  sub: 'Bans, picks and what is locked in a Fearless series',
  brief: 'Bans and picks to expect',
  icon: Swords,
} as const
const CHAMPIONS = {
  to: '/teams/$team/champions',
  label: 'Champions',
  sub: 'How they play each champion: side, order, items and partners',
  brief: 'How they play each one',
  icon: UserRound,
} as const
const ITEMS = {
  to: '/teams/$team/items',
  label: 'Items',
  sub: 'What each player builds first, and when',
  brief: 'First items and when',
  icon: Boxes,
} as const
const REPORT = {
  to: '/teams/$team/report',
  label: 'Match report',
  sub: 'One to three printable pages for the desk',
  brief: 'Pages for the desk',
  icon: FileText,
} as const

export const FEATURED = [DRAFT, CHAMPIONS, ITEMS, REPORT] as const

export const NAV = [
  {
    group: 'Team',
    items: [
      { to: START, label: 'Start', brief: 'The team at a glance', icon: House },
      { to: '/teams/$team/players', label: 'Players', brief: 'Who plays what', icon: Users },
      CHAMPIONS,
      ITEMS,
      { to: '/teams/$team/economy', label: 'Economy', brief: 'Gold and lanes', icon: Coins },
    ],
  },
  {
    group: 'On the map',
    items: [
      {
        to: '/teams/$team/objectives',
        label: 'Objectives',
        brief: 'What they take first',
        icon: Castle,
      },
      {
        to: '/teams/$team/maps',
        label: 'Vision and fights',
        brief: 'Wards, kills and deaths',
        icon: Eye,
      },
      {
        to: '/teams/$team/jungle',
        label: 'Jungle',
        brief: 'Where the jungler starts',
        icon: Trees,
      },
    ],
  },
  {
    group: 'Next opponent',
    items: [
      DRAFT,
      {
        to: '/teams/$team/matchup',
        label: 'Head to head',
        brief: 'Both teams side by side',
        icon: ArrowLeftRight,
      },
      REPORT,
      {
        to: '/teams/$team/forecast',
        label: 'Beat the forecast',
        brief: 'Call their draft yourself',
        icon: Target,
      },
    ],
  },
] as const
// nothing to show for a team with results only
const DETAIL_PAGES: readonly (PageName | 'start' | undefined)[] = [
  'items',
  'jungle',
  'objectives',
  'maps',
  'economy',
]
export const needsDetail = (to: string) => DETAIL_PAGES.includes(tabOf(to))

/** The pages of a team, without those that need detail it does not have. */
export const navOf = (detail: boolean) =>
  detail
    ? NAV
    : NAV.map((g) => ({ ...g, items: g.items.filter((t) => !needsDetail(t.to)) })).filter(
        (g) => g.items.length > 0,
      )

export const TABS: readonly { to: string; label: string; icon: LucideIcon }[] = NAV.flatMap((g) => [
  ...g.items,
])
export const UNSCOUTED = [
  {
    group: 'Scout',
    items: [{ to: '/teams', label: 'Choose team', brief: 'Pick who to scout', icon: Search }],
  },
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
) => {
  const kept = page === 'match' ? undefined : page
  return teamTarget(team, kept, searchFor(kept, vs === team ? rest : { ...rest, vs }))
}
