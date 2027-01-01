import { Check, type LucideIcon, X } from 'lucide-react'
import { type HistoryStep, Side, StepKind, StepWho } from '@/api/generated'
import { ChampionIcon, WideArt } from '@/components/shared/pictures/champion-icon'
import { Note, SubHead } from '@/components/shared/layout/block'
import { TEXT } from '@/components/draft/room/sides'
import { ChampionName, TeamName } from '@/components/shared/layout/names'
import { PhotoTile } from '@/components/shared/cards/photo-tile'
import { useLinks } from '@/hooks/address/use-links'
import { capitalise } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import type { MatchPartProps } from './part'

const OTHER = { [Side.blue]: Side.red, [Side.red]: Side.blue } as const
const ROW = 'grid grid-cols-[repeat(auto-fit,minmax(5.25rem,1fr))] gap-2'

type StepTileProps = { s: HistoryStep; of: string }

const BanTile = ({ s, of }: StepTileProps) => (
  <li className="grid content-center justify-items-center gap-1.5 rounded-md border border-negative/35 bg-negative/10 px-1 py-2.5 text-center">
    {s.champion ? (
      <>
        <ChampionIcon name={s.champion} size={40} banned className="rounded-md" />
        <span className="max-w-full text-label break-words text-muted-foreground line-through decoration-negative">
          <ChampionName name={s.champion} of={of} />
        </span>
      </>
    ) : (
      <>
        <span aria-hidden className="size-10 rounded-md bg-track" />
        <span className="text-label text-muted-foreground">No ban</span>
      </>
    )}
    <span className="text-caption text-muted-foreground">#{s.step}</span>
  </li>
)

function PickTile({ s, of }: StepTileProps) {
  const links = useLinks(of)
  if (!s.champion) return null
  return (
    <li>
      <PhotoTile
        art={<WideArt name={s.champion} />}
        above={s.role && capitalise(s.role)}
        name={s.champion}
        note={`#${s.step}`}
        go={links.champion(s.champion)}
        className="min-h-32"
      />
    </li>
  )
}

type HeadProps = { icon: LucideIcon; look: string; children: string }

const Head = ({ icon: Icon, look, children }: HeadProps) => (
  <p className={cn('mb-2 flex items-center gap-1.5 text-label font-semibold', look)}>
    <Icon aria-hidden strokeWidth={3} className="size-3.5" />
    {children}
  </p>
)

type TeamStepsProps = { slug: string; side: Side; first: boolean; steps: HistoryStep[] }

function TeamSteps({ slug, side, first, steps }: TeamStepsProps) {
  return (
    <section>
      <SubHead>
        <TeamName slug={slug} />
        {' · '}
        <span className={TEXT[side]}>{side === Side.blue ? 'Blue' : 'Red'} side</span>
        {first && ' · First pick'}
      </SubHead>
      <div className="grid gap-4 @3xl:grid-cols-[2fr_3fr]">
        <div className="flex flex-col">
          <Head icon={X} look="text-negative">
            Banned
          </Head>
          <ol className={cn(ROW, 'grow')}>
            {steps
              .filter((s) => s.kind === StepKind.ban)
              .map((s) => (
                <BanTile key={s.step} s={s} of={slug} />
              ))}
          </ol>
        </div>
        <div>
          <Head icon={Check} look="text-positive">
            Picked
          </Head>
          <ol className={ROW}>
            {steps
              .filter((s) => s.kind === StepKind.pick)
              .map((s) => (
                <PickTile key={s.step} s={s} of={slug} />
              ))}
          </ol>
        </div>
      </div>
    </section>
  )
}

export function Draft({ s, game, team }: MatchPartProps) {
  const teams = [
    { who: StepWho.team, slug: team, side: game.side, first: game.first_pick },
    { who: StepWho.opponent, slug: s.opponent, side: OTHER[game.side], first: !game.first_pick },
  ]
  return (
    <div className="grid gap-7">
      {game.steps.length === 0 ? (
        <Note>The bans and picks of this game are not in the data.</Note>
      ) : (
        teams.map(({ who, ...t }) => (
          <TeamSteps key={who} {...t} steps={game.steps.filter((x) => x.who === who)} />
        ))
      )}
      {!game.patch && <Note>The patch is not in the data.</Note>}
    </div>
  )
}
