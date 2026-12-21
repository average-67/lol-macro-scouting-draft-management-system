export type TeamOption = {
  slug: string
  name: string
  tag: string
  sub: string
  group: string
  region?: string
  country?: string
  tags?: string[]
  off?: string
}

export const CLOUD9 = 'cloud9'

// Cloud9 leads every team list, whatever the sort; absent or filtered out, the order is unchanged.
export const cloud9First = <T extends { slug: string }>(teams: T[]): T[] => [
  ...teams.filter((t) => t.slug === CLOUD9),
  ...teams.filter((t) => t.slug !== CLOUD9),
]
