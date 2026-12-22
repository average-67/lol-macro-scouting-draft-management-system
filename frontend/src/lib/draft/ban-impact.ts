import type { BanImpact, ChampionStat } from '@/api/generated'

export type BanRow = { champion: string; impact: BanImpact }

export type Gone = { has: (champion: string) => boolean }

export const banRows = (champions: ChampionStat[], gone: Gone = new Set()) =>
  champions
    .flatMap((c): BanRow[] =>
      c.ban_impact && c.ban_impact.banned.total > 0 && !gone.has(c.champion)
        ? [{ champion: c.champion, impact: c.ban_impact }]
        : [],
    )
    .sort((a, b) => b.impact.banned.total - a.impact.banned.total)
