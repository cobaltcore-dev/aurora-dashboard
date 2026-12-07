import { useLingui } from "@lingui/react/macro"
import { Status } from "@cloudoperators/juno-ui-components"
import { trpcReact } from "@/client/trpcClient"
import { ContentHeader } from "@/client/components/ContentHeader/ContentHeader"
import { SharedFileSystemDetailLoadError } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/SharedFileSystemDetailLoadError"
import type { SnapshotPagePath } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/SharedFileSystemIdLink"
import { getSharedFileSystemDisplayName } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/shareListUtils"
import { ShareSnapshotDetailsView } from "./ShareSnapshotDetailsView"

interface ShareSnapshotLoadErrorProps {
  error: unknown
  onRetry: () => void
}

export function ShareSnapshotLoadError({ error, onRetry }: ShareSnapshotLoadErrorProps) {
  const { t } = useLingui()
  return (
    <SharedFileSystemDetailLoadError
      error={error}
      onRetry={onRetry}
      notFoundTitle={t`Share Snapshot Not Found`}
      notFoundDescription={t`This share snapshot does not exist or is not accessible in this project.`}
      forbiddenDescription={t`You do not have the required permissions to view this share snapshot.`}
      errorTitle={t`Error Loading Share Snapshot`}
      errorDescription={t`The share snapshot could not be loaded. Try again.`}
    />
  )
}

interface ShareSnapshotDetailProps {
  projectId: string
  snapshotId: string
  /** See `ShareSnapshotDetailsView` */
  openedFrom?: Omit<SnapshotPagePath, "snapshotId">
}

// The snapshot's crumb is set by the layout route above it (ShareSnapshotLayout)
export function ShareSnapshotDetail({ projectId, snapshotId, openedFrom }: ShareSnapshotDetailProps) {
  const { t } = useLingui()

  const {
    data: snapshot,
    status,
    error,
    refetch,
  } = trpcReact.sharedFileSystem.getSnapshotById.useQuery({ project_id: projectId, snapshotId }, { retry: false })

  if (status === "pending") {
    return <Status status="progress" title={t`Loading Share Snapshot Details…`} />
  }

  if (status === "error") {
    return <ShareSnapshotLoadError error={error} onRetry={() => void refetch()} />
  }

  return (
    <>
      <ContentHeader title={getSharedFileSystemDisplayName(snapshot)} projectId={projectId} />
      <ShareSnapshotDetailsView snapshot={snapshot} projectId={projectId} openedFrom={openedFrom} />
    </>
  )
}
