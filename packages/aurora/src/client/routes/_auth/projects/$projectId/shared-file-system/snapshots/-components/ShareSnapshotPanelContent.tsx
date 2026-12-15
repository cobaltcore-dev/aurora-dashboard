import { useLingui } from "@lingui/react/macro"
import { Status } from "@cloudoperators/juno-ui-components"
import { trpcReact } from "@/client/trpcClient"
import { useSharedFileSystemPermissions } from "@/client/hooks/useSharedFileSystemPermissions"
import { SharedFileSystemForbiddenMessage } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/SharedFileSystemForbiddenMessage"
import { SharedFileSystemPanelLoadError } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/SharedFileSystemPanelLoadError"
import { ShareSnapshotDetailsView } from "./ShareSnapshotDetailsView"

interface ShareSnapshotPanelContentProps {
  projectId: string
  snapshotId: string
  /** The share whose page the Panel is open on, see `ShareSnapshotDetailsView` */
  currentShareId: string
}

/**
 * Content of the share-snapshot Panel. The scope layout no longer gates snapshots, so this checks
 * `canReadSnapshots` itself and does not query without it.
 */
export function ShareSnapshotPanelContent({ projectId, snapshotId, currentShareId }: ShareSnapshotPanelContentProps) {
  const { t } = useLingui()
  const permissions = useSharedFileSystemPermissions(projectId)

  const {
    data: snapshot,
    status,
    error,
    refetch,
  } = trpcReact.sharedFileSystem.getSnapshotById.useQuery(
    { project_id: projectId, snapshotId },
    { retry: false, enabled: permissions.canReadSnapshots }
  )

  if (permissions.isPending) {
    return <Status status="progress" title={t`Loading Share Snapshot Details…`} />
  }

  if (!permissions.canReadSnapshots) {
    return <SharedFileSystemForbiddenMessage body={t`You don't have permission to view snapshots in this project.`} />
  }

  if (status === "pending") {
    return <Status status="progress" title={t`Loading Share Snapshot Details…`} />
  }

  if (status === "error") {
    return (
      <SharedFileSystemPanelLoadError
        error={error}
        onRetry={() => void refetch()}
        notFoundTitle={t`Share Snapshot Not Found`}
        notFoundDescription={t`This share snapshot does not exist or is not accessible in this project.`}
        forbiddenDescription={t`You do not have the required permissions to view this share snapshot.`}
        errorTitle={t`Error Loading Share Snapshot`}
        errorDescription={t`The share snapshot could not be loaded. Try again.`}
      />
    )
  }

  return <ShareSnapshotDetailsView snapshot={snapshot} projectId={projectId} currentShareId={currentShareId} />
}
