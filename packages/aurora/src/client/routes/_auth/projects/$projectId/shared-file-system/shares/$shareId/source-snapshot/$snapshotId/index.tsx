import { createFileRoute, useRouter, type ErrorComponentProps } from "@tanstack/react-router"
import { t } from "@lingui/core/macro"
import type { RouteInfo } from "@/client/routes/routeInfo"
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

export const Route = createFileRoute(
  "/_auth/projects/$projectId/shared-file-system/shares/$shareId/source-snapshot/$snapshotId/"
)({
  staticData: {
    section: "storage",
    service: "shared-file-system",
    analytics: { name: "shared-file-system.snapshots.detail" },
  } satisfies RouteInfo,
  head: () => ({ meta: [{ title: t`Share Snapshot` }] }),
  component: SnapshotDetailRoute,
  errorComponent: ShareSnapshotDetailErrorComponent,
})

function SnapshotDetailRoute() {
  const { projectId, shareId, snapshotId } = Route.useParams()
  return (
    <ShareSnapshotDetail
      key={snapshotId}
      projectId={projectId}
      snapshotId={snapshotId}
      openedFrom={{ from: "source-snapshot", shareId }}
    />
  )
}
