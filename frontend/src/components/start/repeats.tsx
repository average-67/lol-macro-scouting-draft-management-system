import type { HabitsOut } from '@/api/generated'
import { Block, Note } from '@/components/shared/layout/block'
import { Holds } from '@/components/shared/cards/holds'
import { PhotoTile } from '@/components/shared/cards/photo-tile'
import { LoadingArt } from '@/components/shared/pictures/champion-icon'
import { shareCard } from '@/lib/stats/tip-cards'
import { useLinks } from '@/hooks/address/use-links'
import { windowKey, ALL_GAMES, windowLabel } from '@/lib/nav/window'
import { unitCount } from '@/lib/text/units'

const SHOWN = 5

type RepeatedBansProps = { h: HabitsOut }

export function RepeatedBans({ h }: RepeatedBansProps) {
  const links = useLinks()
  const bans = h.repeats.filter((r) => r.kind === 'ban').slice(0, SHOWN)
  return (
    <Block
      mark="ban"
      title="Bans that repeat"
      test={<Holds kind="ban_line" />}
      aside={windowKey(h.window) === ALL_GAMES ? undefined : windowLabel(h.window)}
      lead="The champions they ban again and again."
      sub={`In at least 2 games, of ${unitCount(h.games)}. Press one to see how they play it.`}
    >
      {bans.length === 0 && <Note>No ban in at least 2 games.</Note>}
      <ul aria-label="Bans that repeat" className="grid h-full grid-cols-2 gap-2 @md:grid-cols-5">
        {bans.map((r) => (
          <li key={r.champion} className="@max-md:first:col-span-2">
            <PhotoTile
              go={links.champion(r.champion)}
              tip={shareCard(r.champion, r.rate, { sub: 'Banned', league: r.league })}
              art={
                <LoadingArt
                  name={r.champion}
                  className="absolute inset-0 -z-10 size-full object-cover object-[50%_18%] opacity-70 grayscale-[70%]"
                />
              }
              name={r.champion}
              share={r.rate}
              bar
              className="min-h-61"
            />
          </li>
        ))}
      </ul>
    </Block>
  )
}
