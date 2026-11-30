import { createFileRoute, useNavigate, useRouter, type ErrorComponentProps } from "@tanstack/react-router"
import { t } from "@lingui/core/macro"
import type { RouteInfo } from "@/client/routes/routeInfo"
import { trpcReact } from "@/client/trpcClient"
import { useRedirectWhenUnrelated } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/useRedirectWhenUnrelated"
import {
  ShareSnapshotDetail,
  ShareSnapshotLoadError,
} from "@/client/routes/_auth/projects/$projectId/shared-file-system/snapshots/-components/ShareSnapshotDetail"

function ShareSnapshotDetailErrorComponent({ error, reset }: ErrorComponentProps) {
  const router = useRouter()

  const handleRetry = () => {
    reset()
    void router.invalidate()
  }

  return <ShareSnapshotLoadError error={error} onRetry={handleRetry} />
}

/**
 * The snapshot a share was created from, opened from the share's Source Snapshot link. The snapshot
 * usually belongs to another share; the trail still leads back to the share the user came from:
 * Shared File System › Shares › my-share › its-source-snapshot.
 */
export const Route = createFileRoute(
  "/_auth/projects/$projectId/shared-file-system/shares/$shareId/source-snapshot/$snapshotId"
)({
  staticData: {
    section: "storage",
    service: "shared-file-system",
    analytics: { name: "shared-file-system.snapshots.detail" },
  } satisfies RouteInfo,
  head: () => ({ meta: [{ title: t`Share Snapshot` }] }),
  component: SourceSnapshotRoute,
  errorComponent: ShareSnapshotDetailErrorComponent,
})

function SourceSnapshotRoute() {
  const { projectId, shareId, snapshotId } = Route.useParams()
  const navigate = useNavigate()
  // Same queries (and cache entries) as the share layout and ShareSnapshotDetail
  const { data: share } = trpcReact.sharedFileSystem.getShareById.useQuery(
    { project_id: projectId, shareId },
    { retry: false }
  )
  const { data: snapshot } = trpcReact.sharedFileSystem.getSnapshotById.useQuery(
    { project_id: projectId, snapshotId },
    { retry: false }
  )

  // Not the share's source snapshot: open it under the share it belongs to
  const ownerShareId = snapshot?.share_id
  useRedirectWhenUnrelated(share && ownerShareId ? share.snapshot_id !== snapshotId : undefined, () => {
    void navigate({
      to: "/projects/$projectId/shared-file-system/shares/$shareId/snapshots/$snapshotId",
      params: { projectId, shareId: ownerShareId as string, snapshotId },
      replace: true,
    })
  })

  return <ShareSnapshotDetail key={snapshotId} projectId={projectId} snapshotId={snapshotId} routeId={Route.id} />
}
