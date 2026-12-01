import { createFileRoute, useRouter, type ErrorComponentProps } from "@tanstack/react-router"
import { t } from "@lingui/core/macro"
import type { RouteInfo } from "@/client/routes/routeInfo"
import { ShareNetworkLoadError } from "@/client/routes/_auth/projects/$projectId/shared-file-system/share-networks/$shareNetworkId/-components/ShareNetworkDetail"
import { ShareNetworkSubnetDetail } from "@/client/routes/_auth/projects/$projectId/shared-file-system/share-networks/$shareNetworkId/-components/ShareNetworkSubnetDetail"

function ShareNetworkSubnetErrorComponent({ error, reset }: ErrorComponentProps) {
  const router = useRouter()

  const handleRetry = () => {
    reset()
    void router.invalidate()
  }

  return <ShareNetworkLoadError error={error} onRetry={handleRetry} />
}

// Shared File System › Shares › my-share › my-share-network › subnet ID
export const Route = createFileRoute(
  "/_auth/projects/$projectId/shared-file-system/shares/$shareId/share-network/$shareNetworkId/subnets/$subnetId"
)({
  staticData: {
    section: "storage",
    service: "shared-file-system",
    analytics: { name: "shared-file-system.share_network_subnets.detail" },
  } satisfies RouteInfo,
  head: () => ({ meta: [{ title: t`Share Network Subnet` }] }),
  component: ShareNetworkSubnetRoute,
  errorComponent: ShareNetworkSubnetErrorComponent,
})

function ShareNetworkSubnetRoute() {
  const { projectId, shareNetworkId, subnetId } = Route.useParams()

  return (
    <ShareNetworkSubnetDetail
      key={subnetId}
      projectId={projectId}
      shareNetworkId={shareNetworkId}
      subnetId={subnetId}
      routeId={Route.id}
    />
  )
}
