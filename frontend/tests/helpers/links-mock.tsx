import type { ReactNode } from 'react'

const linksOf = (of = 'own') => ({
  team: (slug: string) => ({ to: `/${slug}` }),
  champion: (name: string) => ({ to: `/${of}/champions/${name}` }),
  player: (name: string) => ({ to: `/${of}/players/${name}` }),
  item: (name: string) => ({ to: `/${of}/items/${name}` }),
})

export const links = { useLinks: linksOf }

type LinkProps = { to: string; children?: ReactNode; 'aria-label'?: string }

export const router = {
  Link: ({ to, children, 'aria-label': label }: LinkProps) => (
    <a href={to} aria-label={label}>
      {children}
    </a>
  ),
  useNavigate: () => () => {},
}

export const teams = {
  useRouteTeam: () => 'own',
  usePageSearch: () => ({}),
  useTeamList: () => ({ name: (slug: string) => slug, options: [] }),
  useTeamOption: (slug: string) => ({ slug }),
  useTeamName: () => 'T1',
}
