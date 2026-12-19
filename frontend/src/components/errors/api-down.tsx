import { useQueryClient } from '@tanstack/react-query'
import type { ErrorComponentProps } from '@tanstack/react-router'
import { useRouter } from '@tanstack/react-router'
import { useEffect, useSyncExternalStore } from 'react'
import { TeamListFailed } from '@/lib/query/load-teams'
import { API_DOWN_TEXT, API_DOWN_TITLE } from './error-copy'
import { primary, RouteError } from './not-found'

export function TeamLayoutError(props: ErrorComponentProps) {
  return props.error instanceof TeamListFailed ? (
    <TeamListDown error={props.error} />
  ) : (
    <RouteError {...props} />
  )
}

const raised = new WeakSet<Error>()

function TeamListDown({ error }: { error: Error }) {
  useEffect(() => {
    if (raised.has(error)) return
    raised.add(error)
    setApiDown(true)
  }, [error])
  return null
}

let down = false
const listeners = new Set<() => void>()
export function setApiDown(value: boolean) {
  if (down === value) return
  down = value
  listeners.forEach((l) => l())
}

export function ApiDownBanner() {
  const isDown = useSyncExternalStore(
    (cb) => (listeners.add(cb), () => void listeners.delete(cb)),
    () => down,
  )
  const queryClient = useQueryClient()
  const router = useRouter()
  if (!isDown) return null
  return (
    <div role="alert" className="mt-6 rounded-lg border border-border bg-card shadow-1 p-5">
      <h2 className="text-section font-semibold">{API_DOWN_TITLE}</h2>
      <p className="mt-1 text-muted-foreground">{API_DOWN_TEXT}</p>
      <button
        type="button"
        className={`${primary} mt-3`}
        onClick={() =>
          queryClient.refetchQueries({ type: 'active' }).then(() => router.invalidate())
        }
      >
        Try again
      </button>
    </div>
  )
}
