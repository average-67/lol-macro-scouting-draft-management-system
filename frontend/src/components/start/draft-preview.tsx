import { ArrowRight } from 'lucide-react'
import { type Option, useForecastRoute, useMatchup } from '@/api/generated'
import { PhotoTile } from '@/components/shared/cards/photo-tile'
import { whyTip } from '@/components/shared/cards/why-text'
import { Holds } from '@/components/shared/cards/holds'
import { Block, SubHead } from '@/components/shared/layout/block'
import { GoLink } from '@/components/shared/layout/go'
import { LoadingArt } from '@/components/shared/pictures/champion-icon'
import { TeamBadge } from '@/components/teams/team-badge'
import { useLinks } from '@/hooks/address/use-links'
import { useTeamList } from '@/hooks/data/use-teams'
import { teamTarget } from '@/lib/nav/nav'
import { ok } from '@/lib/query/api'
import { cn } from '@/lib/utils'

const SHOWN = 5

type ChampionRowProps = { of: string; label: string; list: Option[]; banned?: boolean }

const ChampionRow = ({ of, label, list, banned }: ChampionRowProps) => {
  const links = useLinks(of)
  return (
    <ul aria-label={label} className="grid grid-cols-3 gap-1.5 @md:grid-cols-5">
      {list.slice(0, SHOWN).map(({ champion, why }) => (
        <li key={champion} className="@max-md:nth-[n+4]:hidden">
          <PhotoTile
            go={links.champion(champion)}
            tip={whyTip({ champion, why })}
            art={
              <LoadingArt
                name={champion}
                className={cn(
                  'absolute inset-0 -z-10 size-full object-cover object-[50%_18%]',
                  banned && 'opacity-60 grayscale-[70%]',
                )}
              />
            }
            name={champion}
            className={cn('p-2! text-label', banned ? 'min-h-28' : 'min-h-44')}
          />
        </li>
      ))}
    </ul>
  )
}

const LOOKS = [
  { fill: 'bg-chart-1', ink: 'text-chart-1' },
  { fill: 'bg-chart-2', ink: 'text-chart-2' },
] as const

type DraftPreviewProps = { them: string; us: string; window: string }

export function DraftPreview({ them, us, window }: DraftPreviewProps) {
  const { list, name } = useTeamList()
  const theirs = ok(useForecastRoute(them, { opponent: us }).data)
  const ours = ok(useForecastRoute(us, { opponent: them }).data)
  const win = ok(useMatchup(them, { opponent: us, window }).data)?.win
  if (!theirs || !ours) return null
  const sides = [
    { slug: them, plan: theirs, chance: win?.chance },
    { slug: us, plan: ours, chance: win && 100 - win.chance },
  ]
  return (
    <Block
      mark="sword"
      title="Likely draft"
      test={<Holds kind="ban_in_list" />}
      lead="What each team is likely to ban and pick first."
      sub="From their latest drafts. The chance is for one game before the draft: in the draft room it moves with every ban and pick."
      aside={
        <GoLink go={teamTarget(us, 'draft', { vs: them, window })} className="text-accent-text">
          Draft room <ArrowRight aria-hidden className="inline size-3.5" />
        </GoLink>
      }
    >
      <div className="grid gap-x-8 gap-y-6 @3xl:grid-cols-2">
        {sides.map(({ slug, chance }, i) => (
          <div
            key={slug}
            className={cn('flex items-center gap-3', i === 1 && '@3xl:flex-row-reverse')}
          >
            <TeamBadge
              slug={slug}
              tag={list.find((t) => t.slug === slug)?.tag ?? ''}
              className="size-10"
            />
            <span className="text-lg font-semibold">{name(slug)}</span>
            {chance !== undefined && (
              <span
                className={cn(
                  'ml-auto flex items-baseline gap-1.5',
                  i === 1 && '@3xl:mr-auto @3xl:ml-0',
                )}
              >
                <span className={cn('font-label text-kpi font-bold tabular-nums', LOOKS[i]!.ink)}>
                  {chance}%
                </span>
                <span className="xn">to win</span>
                {i === 0 && <Holds kind={win?.kind ?? 'win_estimate'} />}
              </span>
            )}
          </div>
        ))}
        {win && (
          <div aria-hidden className="-mt-3 flex h-bar gap-1 @3xl:col-span-2">
            <span
              className={cn('bar-fill rounded-full', LOOKS[0].fill)}
              style={{ width: `${win.chance}%` }}
            />
            <span className={cn('grow rounded-full', LOOKS[1].fill)} />
          </div>
        )}
        {sides.map(({ slug, plan }) => (
          <div key={slug} className="grid gap-4">
            <div>
              <SubHead>First bans of {name(slug)}</SubHead>
              <ChampionRow
                of={slug}
                label={`First bans of ${name(slug)}`}
                list={plan.bans}
                banned
              />
            </div>
            <div>
              <SubHead>First picks of {name(slug)}</SubHead>
              <ChampionRow
                of={slug}
                label={`First picks of ${name(slug)}`}
                list={plan.first_picks}
              />
            </div>
          </div>
        ))}
      </div>
    </Block>
  )
}
