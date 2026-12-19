import { createFileRoute } from '@tanstack/react-router'
import { AboutTeam } from '@/components/about/about'
import { PageHead } from '@/components/page-head/page-head'

export const Route = createFileRoute('/about')({
  component: () => (
    <>
      <PageHead plain />
      <AboutTeam app="Draftbook" sibling="Roundbook, for VALORANT" />
    </>
  ),
})
