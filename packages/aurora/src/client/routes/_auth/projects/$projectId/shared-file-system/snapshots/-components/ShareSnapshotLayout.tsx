import { Outlet } from "@tanstack/react-router"
import { trpcReact } from "@/client/trpcClient"
import { useSetBreadcrumb } from "@/client/hooks/useSetBreadcrumb"
import { getSharedFileSystemDisplayName } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/shareListUtils"

interface ShareSnapshotLayoutProps {
  projectId: string
  snapshotId: string
  /** Route.id of the layout route, the key of the snapshot's crumb */
  routeId: string
}

/**
 * Layout of a snapshot opened from a share and of the source share opened from it. Owns the
 * snapshot's crumb: the ID while loading or on error, the name on success.
 */
export function ShareSnapshotLayout({ projectId, snapshotId, routeId }: ShareSnapshotLayoutProps) {
  // Same query (and cache entry) as ShareSnapshotDetail
  const { data: snapshot } = trpcReact.sharedFileSystem.getSnapshotById.useQuery(
    { project_id: projectId, snapshotId },
    { retry: false }
  )

  useSetBreadcrumb(routeId, snapshot ? getSharedFileSystemDisplayName(snapshot) : snapshotId)

  return <Outlet />
}
