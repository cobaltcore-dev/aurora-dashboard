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

// A snapshot opened from its share's Snapshots tab: Shared File System › Shares › my-share › my-snapshot
export const Route = createFileRoute(
  "/_auth/projects/$projectId/shared-file-system/shares/$shareId/snapshots/$snapshotId"
)({
  staticData: {
    section: "storage",
    service: "shared-file-system",
    analytics: { name: "shared-file-system.snapshots.detail" },
  } satisfies RouteInfo,
  head: () => ({ meta: [{ title: t`Share Snapshot` }] }),
  component: ShareSnapshotUnderShareRoute,
  errorComponent: ShareSnapshotDetailErrorComponent,
})

function ShareSnapshotUnderShareRoute() {
  const { projectId, shareId, snapshotId } = Route.useParams()
  const navigate = useNavigate()
  // Same query (and cache entry) as ShareSnapshotDetail
  const { data: snapshot } = trpcReact.sharedFileSystem.getSnapshotById.useQuery(
    { project_id: projectId, snapshotId },
    { retry: false }
  )

  // A snapshot of another share: open it under the share it belongs to
  const ownerShareId = snapshot?.share_id
  useRedirectWhenUnrelated(ownerShareId ? ownerShareId !== shareId : undefined, () => {
    void navigate({
      to: "/projects/$projectId/shared-file-system/shares/$shareId/snapshots/$snapshotId",
      params: { projectId, shareId: ownerShareId as string, snapshotId },
      replace: true,
    })
  })

  return <ShareSnapshotDetail key={snapshotId} projectId={projectId} snapshotId={snapshotId} routeId={Route.id} />
}
