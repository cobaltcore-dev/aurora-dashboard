import { Suspense } from "react"
import { createFileRoute } from "@tanstack/react-router"
import { QueryErrorResetBoundary } from "@tanstack/react-query"
import { ErrorBoundary } from "react-error-boundary"
import { t } from "@lingui/core/macro"
import { useLingui } from "@lingui/react/macro"
import { TRPCClientError } from "@trpc/client"
import { Button, Status } from "@cloudoperators/juno-ui-components"
import type { RouteInfo } from "@/client/routes/routeInfo"
import { ContentHeader } from "@/client/components/ContentHeader/ContentHeader"
import { KeypairsAccessDenied } from "./-components/KeypairsAccessDenied"
import { Keypairs } from "./-components/List"

export const Route = createFileRoute("/_auth/projects/$projectId/compute/ssh-key-pairs/")({
  staticData: {
    section: "compute",
    service: "keypairs",
    analytics: {
      name: "compute.keypairs.list",
    },
  } satisfies RouteInfo,
  head: () => ({ meta: [{ title: t`SSH Key Pairs` }] }),
  component: RouteComponent,
})

function RouteComponent() {
  const { t } = useLingui()
  const { projectId } = Route.useParams()

  return (
    <>
      <ContentHeader title={t`SSH Key Pairs`} projectId={projectId} />
      <QueryErrorResetBoundary>
        {({ reset }) => (
          <ErrorBoundary
            onReset={reset}
            fallbackRender={({ error, resetErrorBoundary }) =>
              error instanceof TRPCClientError && error.data?.code === "FORBIDDEN" ? (
                <KeypairsAccessDenied />
              ) : (
                <Status
                  status="error"
                  role="alert"
                  aria-live="assertive"
                  title={t`Failed to Load SSH Key Pairs`}
                  body={error instanceof Error ? error.message : t`An unexpected error occurred.`}
                  action={<Button variant="primary" label={t`Retry`} onClick={resetErrorBoundary} />}
                />
              )
            }
          >
            <Suspense fallback={<Status status="progress" title={t`Loading SSH Key Pairs...`} />}>
              <Keypairs />
            </Suspense>
          </ErrorBoundary>
        )}
      </QueryErrorResetBoundary>
    </>
  )
}
