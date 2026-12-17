import { createFileRoute, Outlet } from "@tanstack/react-router"
import { trpcReact } from "@/client/trpcClient"
import { useSetBreadcrumb } from "@/client/hooks/useSetBreadcrumb"
import { getSharedFileSystemDisplayName } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/utils/shareListUtils"

/**
 * Layout of a share and of the share network opened from it.
 * Owns the share's crumb, so the trail shows the path the user came by:
 * Shared File System › Shares › my-share › my-share-network.
 */
export const Route = createFileRoute("/_auth/projects/$projectId/shared-file-system/shares/$shareId")({
  component: ShareLayout,
})

function ShareLayout() {
  const { projectId, shareId } = Route.useParams()
  // Same query (and cache entry) as the share detail page
  const { data: share } = trpcReact.sharedFileSystem.getShareById.useQuery(
    { project_id: projectId, shareId },
    { retry: false }
  )

  useSetBreadcrumb(Route.id, share ? getSharedFileSystemDisplayName(share) : shareId)

  return <Outlet />
}
