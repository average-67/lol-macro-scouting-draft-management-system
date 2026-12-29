import type { ProvenBans as Proven } from '@/api/generated'
import { Holds } from '@/components/shared/holds'
import { Block } from '@/components/shared/layout'
import { gap, Ring } from '@/components/shared/plots'
import { Share } from '@/components/shared/share'
import { percentOf } from '@/lib/stats/shapes'

type ProvenBansProps = { p: Proven; name: string }

/** How much of their bans they spend on what the other lineup plays most, beside the league. */
export const ProvenBans = ({ p, name }: ProvenBansProps) =>
  p.team.total > 0 && (
    <Block
      mark="crown"
      title={`Does ${name} ban comfort picks?`}
      lead="Bans on the champions the other lineup plays most."
      sub="Counted from each player's latest games before that day."
    >
      <div className="flex h-full flex-wrap items-center justify-center gap-x-8 gap-y-4">
        <Ring label="Their bans" share={p.team} unit="bans" />
        <div>
          <p className="flex items-center gap-2 text-section font-bold">
            {gap(percentOf(p.team) - percentOf(p.league))}
            <Holds kind="proven_bans" />
          </p>
          <p className="text-muted-foreground">
            The league: <Share share={p.league} unit="bans" percent compact />
          </p>
        </div>
      </div>
    </Block>
  )
