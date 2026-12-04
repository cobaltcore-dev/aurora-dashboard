import { createFileRoute, Outlet, useMatches } from "@tanstack/react-router"
import { trpcReact } from "@/client/trpcClient"
import { useSetBreadcrumb } from "@/client/hooks/useSetBreadcrumb"
import { getSharedFileSystemDisplayName } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/shareListUtils"
import type {
  SharedFileSystemRouteId,
  SharedFileSystemRoutePath,
} from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/routeTypes"

/**
 * Layout of a share and of the resources opened from it (its snapshots, its share network).
 * Owns the share's crumb, so the trail shows the path the user came by:
 * Shared File System › Shares › my-share › my-snapshot.
 */
export const Route = createFileRoute("/_auth/projects/$projectId/shared-file-system/shares/$shareId")({
  component: ShareLayout,
})

const SNAPSHOT_CHILD_ROUTE_ID =
  "/_auth/projects/$projectId/shared-file-system/shares/$shareId/snapshots/$snapshotId" satisfies SharedFileSystemRouteId
const SNAPSHOTS_TAB_PATH =
  "/projects/$projectId/shared-file-system/shares/$shareId/snapshots" satisfies SharedFileSystemRoutePath

function ShareLayout() {
  const { projectId, shareId } = Route.useParams()
  const matches = useMatches()
  // Same query (and cache entry) as the share detail page
  const { data: share } = trpcReact.sharedFileSystem.getShareById.useQuery(
    { project_id: projectId, shareId },
    { retry: false }
  )

  // From a snapshot, the share's crumb returns to the share's Snapshots tab
  const openedFromSnapshotsTab = matches.some((m) => m.routeId === SNAPSHOT_CHILD_ROUTE_ID)
  useSetBreadcrumb(Route.id, share ? getSharedFileSystemDisplayName(share) : shareId, {
    to: openedFromSnapshotsTab ? SNAPSHOTS_TAB_PATH : undefined,
  })

  return <Outlet />
}
