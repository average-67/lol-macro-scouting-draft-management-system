import type { ProvenBans as Proven } from '@/api/generated'
import { Holds } from '@/components/shared/holds'
import { Block } from '@/components/shared/layout'
import { Ring } from '@/components/shared/plots'
import { Share } from '@/components/shared/share'
import { percentOf } from '@/lib/stats/shapes'
import { gapPoints } from '@/lib/stats/tip'

type ProvenBansProps = { p: Proven; name: string }

/** How much of their bans they spend on what the other lineup plays most, beside the league. */
export const ProvenBans = ({ p, name }: ProvenBansProps) =>
  p.team.total > 0 && (
    <Block
      mark="crown"
      title={`Does ${name} ban comfort picks?`}
      lead="Bans on the champions the other lineup plays most."
      sub="Counted from each player's latest games before that day."
      aside={<Holds kind="proven_bans" />}
    >
      <div className="flex h-full flex-wrap items-center justify-center gap-x-8 gap-y-4">
        <Ring label="Their bans" share={p.team} unit="bans" />
        <p className="text-muted-foreground">
          <b className="block text-section text-foreground">
            {gapPoints(percentOf(p.team), percentOf(p.league))}
          </b>
          league <Share share={p.league} unit="bans" percent compact />
        </p>
      </div>
    </Block>
  )
