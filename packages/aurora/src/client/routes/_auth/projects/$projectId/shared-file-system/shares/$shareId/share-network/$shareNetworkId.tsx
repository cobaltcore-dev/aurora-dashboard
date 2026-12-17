import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { trpcReact } from "@/client/trpcClient"
import { useRedirectWhenUnrelated } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/useRedirectWhenUnrelated"
import { ShareNetworkLayout } from "@/client/routes/_auth/projects/$projectId/shared-file-system/share-networks/$shareNetworkId/-components/ShareNetworkLayout"

// The share network of a share: Shared File System › Shares › my-share › my-share-network
export const Route = createFileRoute(
  "/_auth/projects/$projectId/shared-file-system/shares/$shareId/share-network/$shareNetworkId"
)({
  component: ShareNetworkOfShareLayout,
})

function ShareNetworkOfShareLayout() {
  const { projectId, shareId, shareNetworkId } = Route.useParams()
  const navigate = useNavigate()
  // Same query (and cache entry) as the parent share layout
  const { data: share } = trpcReact.sharedFileSystem.getShareById.useQuery(
    { project_id: projectId, shareId },
    { retry: false }
  )

  useRedirectWhenUnrelated(share ? share.share_network_id !== shareNetworkId : undefined, () => {
    void navigate({
      to: "/projects/$projectId/shared-file-system/share-networks/$shareNetworkId",
      params: { projectId, shareNetworkId },
      search: true,
      replace: true,
    })
  })

  return <ShareNetworkLayout projectId={projectId} shareNetworkId={shareNetworkId} routeId={Route.id} />
}
