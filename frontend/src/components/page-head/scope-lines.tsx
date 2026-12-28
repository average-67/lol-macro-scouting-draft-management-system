type ScopeLinesProps = { detail: number; games: number }

export const ScopeLines = ({ detail, games }: ScopeLinesProps) => (
  <p data-scope className="head-sub mt-2 text-label text-muted-foreground">
    <span className="-mx-1 rounded-sm bg-card/90 box-decoration-clone px-1 py-0.5">
      {detail} of {games} games have in-game detail
    </span>
  </p>
)
