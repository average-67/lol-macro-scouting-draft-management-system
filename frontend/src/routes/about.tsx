import { createFileRoute } from '@tanstack/react-router'
import { AboutTeam } from '@/components/scout/about'
import { PageHead } from '@/components/scout/shell'

export const Route = createFileRoute('/about')({
  component: () => (
    <>
      <PageHead plain />
      <AboutTeam app="Draftbook" sibling="Roundbook, for VALORANT" />
    </>
  ),
})
