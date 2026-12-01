import { createFileRoute, useMatches, useNavigate } from "@tanstack/react-router"
import { trpcReact } from "@/client/trpcClient"
import { useRedirectWhenUnrelated } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/useRedirectWhenUnrelated"
import type { SharedFileSystemRouteId } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/routeTypes"
import { ShareSnapshotLayout } from "@/client/routes/_auth/projects/$projectId/shared-file-system/snapshots/-components/ShareSnapshotLayout"

const SOURCE_SHARE_ROUTE_ID =
  "/_auth/projects/$projectId/shared-file-system/shares/$shareId/source-snapshot/$snapshotId/source-share/$sourceShareId" satisfies SharedFileSystemRouteId

/**
 * The snapshot a share was created from, opened from the share's Source Snapshot link. The snapshot
 * usually belongs to another share; the trail still leads back to the share the user came from:
 * Shared File System › Shares › my-share › its-source-snapshot (› the snapshot's source share).
 */
export const Route = createFileRoute(
  "/_auth/projects/$projectId/shared-file-system/shares/$shareId/source-snapshot/$snapshotId"
)({
  component: SourceSnapshotLayout,
})

function SourceSnapshotLayout() {
  const { projectId, shareId, snapshotId } = Route.useParams()
  const navigate = useNavigate()
  const matches = useMatches()
  // Same queries (and cache entries) as the share layout and ShareSnapshotDetail
  const { data: share } = trpcReact.sharedFileSystem.getShareById.useQuery(
    { project_id: projectId, shareId },
    { retry: false }
  )
  const { data: snapshot } = trpcReact.sharedFileSystem.getSnapshotById.useQuery(
    { project_id: projectId, snapshotId },
    { retry: false }
  )
  const sourceShareId = (
    matches.find((m) => m.routeId === SOURCE_SHARE_ROUTE_ID)?.params as { sourceShareId?: string } | undefined
  )?.sourceShareId

  // Not the share's source snapshot: open it (and its source share) under the share it belongs to
  const ownerShareId = snapshot?.share_id
  useRedirectWhenUnrelated(share && ownerShareId ? share.snapshot_id !== snapshotId : undefined, () => {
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
