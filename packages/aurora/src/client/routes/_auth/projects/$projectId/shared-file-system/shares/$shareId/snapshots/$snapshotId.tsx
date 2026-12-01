import { createFileRoute, useMatches, useNavigate } from "@tanstack/react-router"
import { trpcReact } from "@/client/trpcClient"
import { useRedirectWhenUnrelated } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/useRedirectWhenUnrelated"
import type { SharedFileSystemRouteId } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/routeTypes"
import { ShareSnapshotLayout } from "@/client/routes/_auth/projects/$projectId/shared-file-system/snapshots/-components/ShareSnapshotLayout"

const SOURCE_SHARE_ROUTE_ID =
  "/_auth/projects/$projectId/shared-file-system/shares/$shareId/snapshots/$snapshotId/source-share/$sourceShareId" satisfies SharedFileSystemRouteId

// A snapshot opened from its share's Snapshots tab: Shared File System › Shares › my-share › my-snapshot (› its source share)
export const Route = createFileRoute(
  "/_auth/projects/$projectId/shared-file-system/shares/$shareId/snapshots/$snapshotId"
)({
  component: ShareSnapshotUnderShareLayout,
})

function ShareSnapshotUnderShareLayout() {
  const { projectId, shareId, snapshotId } = Route.useParams()
  const navigate = useNavigate()
  const matches = useMatches()
  // Same query (and cache entry) as ShareSnapshotDetail
  const { data: snapshot } = trpcReact.sharedFileSystem.getSnapshotById.useQuery(
    { project_id: projectId, snapshotId },
    { retry: false }
  )
  const sourceShareId = (
    matches.find((m) => m.routeId === SOURCE_SHARE_ROUTE_ID)?.params as { sourceShareId?: string } | undefined
  )?.sourceShareId

  // A snapshot of another share: open it (and its source share) under the share it belongs to
  const ownerShareId = snapshot?.share_id
  useRedirectWhenUnrelated(ownerShareId ? ownerShareId !== shareId : undefined, () => {
    if (sourceShareId) {
      void navigate({
        to: "/projects/$projectId/shared-file-system/shares/$shareId/snapshots/$snapshotId/source-share/$sourceShareId",
        params: { projectId, shareId: ownerShareId as string, snapshotId, sourceShareId },
        search: true,
        replace: true,
      })
    } else {
      void navigate({
        to: "/projects/$projectId/shared-file-system/shares/$shareId/snapshots/$snapshotId",
        params: { projectId, shareId: ownerShareId as string, snapshotId },
        replace: true,
      })
    }
  })

  return <ShareSnapshotLayout projectId={projectId} snapshotId={snapshotId} routeId={Route.id} />
}
