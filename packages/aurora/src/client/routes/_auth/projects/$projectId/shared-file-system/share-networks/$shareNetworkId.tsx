import { createFileRoute } from "@tanstack/react-router"
import { ShareNetworkLayout } from "./$shareNetworkId/-components/ShareNetworkLayout"

// Shared File System › Share Networks › my-share-network (› my-security-service or share server)
export const Route = createFileRoute("/_auth/projects/$projectId/shared-file-system/share-networks/$shareNetworkId")({
  component: CanonicalShareNetworkLayout,
})

function CanonicalShareNetworkLayout() {
  const { projectId, shareNetworkId } = Route.useParams()
  return (
    <ShareNetworkLayout
      projectId={projectId}
      shareNetworkId={shareNetworkId}
      routeId={Route.id}
      securityServiceRouteId="/_auth/projects/$projectId/shared-file-system/share-networks/$shareNetworkId/security-services/$securityServiceId"
      securityServicesTabPath="/projects/$projectId/shared-file-system/share-networks/$shareNetworkId/security-services"
      shareServerRouteId="/_auth/projects/$projectId/shared-file-system/share-networks/$shareNetworkId/share-servers/$shareServerId"
      shareServersTabPath="/projects/$projectId/shared-file-system/share-networks/$shareNetworkId/share-servers"
    />
  )
}
