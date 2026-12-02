import { createFileRoute } from "@tanstack/react-router"
import { t } from "@lingui/core/macro"
import { useLingui } from "@lingui/react/macro"
import type { RouteInfo } from "@/client/routes/routeInfo"
import { ContentHeader } from "@/client/components/ContentHeader/ContentHeader"
import { Keypairs } from "./-components/List"

export const Route = createFileRoute("/_auth/projects/$projectId/compute/keypairs/")({
  staticData: {
    section: "compute",
    service: "keypairs",
    analytics: {
      name: "compute.keypairs.list",
    },
  } satisfies RouteInfo,
  head: () => ({ meta: [{ title: t`Keypairs` }] }),
  component: RouteComponent,
})

function RouteComponent() {
  const { t } = useLingui()
  const { projectId } = Route.useParams()
  const { trpcClient } = Route.useRouteContext()

  return (
    <>
      <ContentHeader title={t`Keypairs`} projectId={projectId} />
      <Keypairs project={projectId} client={trpcClient!} />
    </>
  )
}
