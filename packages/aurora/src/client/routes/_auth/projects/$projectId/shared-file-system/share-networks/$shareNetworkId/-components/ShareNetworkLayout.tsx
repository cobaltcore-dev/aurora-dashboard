import { Outlet } from "@tanstack/react-router"
import { trpcReact } from "@/client/trpcClient"
import { useSetBreadcrumb } from "@/client/hooks/useSetBreadcrumb"
import { getSharedFileSystemDisplayName } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/utils/shareListUtils"
import type { SharedFileSystemRouteId } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/routeTypes"

interface ShareNetworkLayoutProps {
  projectId: string
  shareNetworkId: string
  /** Route.id of the layout route, the key of the share network's crumb */
  routeId: SharedFileSystemRouteId
}

/**
 * Layout of a share network detail page; owns its crumb (its name, the ID while loading or on error).
 */
export function ShareNetworkLayout({ projectId, shareNetworkId, routeId }: ShareNetworkLayoutProps) {
  // Same query (and cache entry) as the share network detail page
  const { data: shareNetwork } = trpcReact.sharedFileSystem.getShareNetworkById.useQuery(
    { project_id: projectId, shareNetworkId },
    { retry: false }
  )

  useSetBreadcrumb(routeId, shareNetwork ? getSharedFileSystemDisplayName(shareNetwork) : shareNetworkId)

  return <Outlet />
}
