import type { ProvenBans as Proven } from '@/api/generated'
import { Holds } from '@/components/shared/holds'
import { Block } from '@/components/shared/layout'
import { Stat, Stats } from '@/components/shared/stat'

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
      <Stats>
        <Stat label="Their bans" share={p.team} league={p.league} unit="bans" />
      </Stats>
    </Block>
  )
