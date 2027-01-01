type ScopeLinesProps = { detail: number; games: number }

export const ScopeLines = ({ detail, games }: ScopeLinesProps) => (
  <span data-scope className="text-label text-muted-foreground">
    {' '}
    {detail}/{games} games have in-game detail.
  </span>
)
