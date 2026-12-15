import { createFileRoute, useMatches, useNavigate } from "@tanstack/react-router"
import { trpcReact } from "@/client/trpcClient"
import { useRedirectWhenUnrelated } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/useRedirectWhenUnrelated"
import type { SharedFileSystemRouteId } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/routeTypes"
import { ShareNetworkLayout } from "@/client/routes/_auth/projects/$projectId/shared-file-system/share-networks/$shareNetworkId/-components/ShareNetworkLayout"

const SECURITY_SERVICE_ROUTE_ID =
  "/_auth/projects/$projectId/shared-file-system/shares/$shareId/share-network/$shareNetworkId/security-services/$securityServiceId" satisfies SharedFileSystemRouteId
const SHARE_SERVER_ROUTE_ID =
  "/_auth/projects/$projectId/shared-file-system/shares/$shareId/share-network/$shareNetworkId/share-servers/$shareServerId" satisfies SharedFileSystemRouteId
const SUBNET_ROUTE_ID =
  "/_auth/projects/$projectId/shared-file-system/shares/$shareId/share-network/$shareNetworkId/subnets/$subnetId" satisfies SharedFileSystemRouteId

// The share network of a share: Shared File System › Shares › my-share › my-share-network (› my-security-service, subnet or share server)
export const Route = createFileRoute(
  "/_auth/projects/$projectId/shared-file-system/shares/$shareId/share-network/$shareNetworkId"
)({
  component: ShareNetworkOfShareLayout,
})

function ShareNetworkOfShareLayout() {
  const { projectId, shareId, shareNetworkId } = Route.useParams()
  const navigate = useNavigate()
  const matches = useMatches()
  // Same query (and cache entry) as the parent share layout
  const { data: share } = trpcReact.sharedFileSystem.getShareById.useQuery(
    { project_id: projectId, shareId },
    { retry: false }
  )

  const securityServiceId = matches.find((m) => m.routeId === SECURITY_SERVICE_ROUTE_ID)?.params as
    { securityServiceId?: string } | undefined
  const subnetId = matches.find((m) => m.routeId === SUBNET_ROUTE_ID)?.params as { subnetId?: string } | undefined
  const shareServer = matches.find((m) => m.routeId === SHARE_SERVER_ROUTE_ID)?.params as
    { shareServerId?: string } | undefined

  useRedirectWhenUnrelated(share ? share.share_network_id !== shareNetworkId : undefined, () => {
    if (securityServiceId?.securityServiceId) {
      void navigate({
        to: "/projects/$projectId/shared-file-system/share-networks/$shareNetworkId/security-services/$securityServiceId",
        params: { projectId, shareNetworkId, securityServiceId: securityServiceId.securityServiceId },
        replace: true,
      })
    } else if (subnetId?.subnetId) {
      void navigate({
        to: "/projects/$projectId/shared-file-system/share-networks/$shareNetworkId/subnets/$subnetId",
        params: { projectId, shareNetworkId, subnetId: subnetId.subnetId },
        replace: true,
      })
    } else if (shareServer?.shareServerId) {
      void navigate({
        to: "/projects/$projectId/shared-file-system/share-networks/$shareNetworkId/share-servers/$shareServerId",
        params: { projectId, shareNetworkId, shareServerId: shareServer.shareServerId },
        replace: true,
      })
    } else {
      void navigate({
        to: "/projects/$projectId/shared-file-system/share-networks/$shareNetworkId",
        params: { projectId, shareNetworkId },
        search: true,
        replace: true,
      })
    }
  })

  return (
    <ShareNetworkLayout
      projectId={projectId}
      shareNetworkId={shareNetworkId}
      routeId={Route.id}
      securityServiceRouteId={SECURITY_SERVICE_ROUTE_ID}
      securityServicesTabPath="/projects/$projectId/shared-file-system/shares/$shareId/share-network/$shareNetworkId/security-services"
      shareServerRouteId={SHARE_SERVER_ROUTE_ID}
      shareServersTabPath="/projects/$projectId/shared-file-system/shares/$shareId/share-network/$shareNetworkId/share-servers"
    />
  )
}
