import type { ProvenBans as Proven } from '@/api/generated'
import { Holds } from '@/components/shared/cards/holds'
import { Block } from '@/components/shared/layout/block'
import { Ring } from '@/components/shared/charts/ring'

type ProvenBansProps = { p: Proven }

export const ProvenBans = ({ p }: ProvenBansProps) =>
  p.team.total > 0 && (
    <Block
      mark="crown"
      title="Bans of comfort picks"
      lead="Bans on the champions the other lineup plays most."
      sub="Counted from each player's latest games before that day."
      test={<Holds kind="proven_bans" />}
    >
      <div className="grid h-full place-items-center *:max-w-52!">
        <Ring label="Their bans" share={p.team} unit="bans" league={p.league} />
      </div>
    </Block>
  )
