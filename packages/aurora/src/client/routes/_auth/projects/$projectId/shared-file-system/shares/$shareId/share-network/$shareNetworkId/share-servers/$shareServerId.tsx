import { createFileRoute, useRouter, type ErrorComponentProps } from "@tanstack/react-router"
import { t } from "@lingui/core/macro"
import type { RouteInfo } from "@/client/routes/routeInfo"
import {
  ShareServerDetail,
  ShareServerLoadError,
} from "@/client/routes/_auth/projects/$projectId/shared-file-system/share-networks/$shareNetworkId/-components/ShareServerDetail"

function ShareServerErrorComponent({ error, reset }: ErrorComponentProps) {
  const router = useRouter()

  const handleRetry = () => {
    reset()
    void router.invalidate()
  }

  return <ShareServerLoadError error={error} onRetry={handleRetry} />
}

// Shared File System › Shares › my-share › my-share-network › share server ID
export const Route = createFileRoute(
  "/_auth/projects/$projectId/shared-file-system/shares/$shareId/share-network/$shareNetworkId/share-servers/$shareServerId"
)({
  staticData: {
    section: "storage",
    service: "shared-file-system",
    analytics: { name: "shared-file-system.share_servers.detail" },
  } satisfies RouteInfo,
  head: () => ({ meta: [{ title: t`Share Server` }] }),
  component: ShareServerRoute,
  errorComponent: ShareServerErrorComponent,
})

function ShareServerRoute() {
  const { projectId, shareNetworkId, shareServerId } = Route.useParams()

  return (
    <ShareServerDetail
      key={shareServerId}
      projectId={projectId}
      shareNetworkId={shareNetworkId}
      shareServerId={shareServerId}
      routeId={Route.id}
    />
  )
}
