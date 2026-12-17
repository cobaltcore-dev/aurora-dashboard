import { useLingui } from "@lingui/react/macro"
import { trpcReact } from "@/client/trpcClient"
import { Status } from "@cloudoperators/juno-ui-components"
import { ContentHeader } from "@/client/components/ContentHeader/ContentHeader"
import { getSharedFileSystemDisplayName } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/utils/shareListUtils"
import { SharedFileSystemDetailLoadError } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/SharedFileSystemDetailLoadError"
import type { OpenedPanel } from "@/client/hooks/usePanelState"
import { ShareDetailsView } from "./ShareDetailsView"
import type { ShareDetailsTab, SharePanelKind } from "./shareDetailUtils"

interface ShareLoadErrorProps {
  error: unknown
  onRetry: () => void
}

/**
 * Error state for the share details, shared by the route error component and the query error state.
 */
export function ShareLoadError({ error, onRetry }: ShareLoadErrorProps) {
  const { t } = useLingui()
  return (
    <SharedFileSystemDetailLoadError
      error={error}
      onRetry={onRetry}
      notFoundTitle={t`Share Not Found`}
      notFoundDescription={t`This share does not exist or is not accessible in this project.`}
      forbiddenDescription={t`You do not have the required permissions to view this share.`}
      errorTitle={t`Error Loading Share`}
      errorDescription={t`The share could not be loaded. Try again.`}
    />
  )
}

interface ShareDetailProps {
  projectId: string
  shareId: string
  activeTab: ShareDetailsTab
  onTabChange: (tab: ShareDetailsTab) => void
  openedPanel?: OpenedPanel<SharePanelKind>
  onOpenPanel: (kind: SharePanelKind, id: string) => void
  onClosePanel: () => void
}

export function ShareDetail({
  projectId,
  shareId,
  activeTab,
  onTabChange,
  openedPanel,
  onOpenPanel,
  onClosePanel,
}: ShareDetailProps) {
  const { t } = useLingui()

  const {
    data: share,
    status,
    error,
    refetch,
  } = trpcReact.sharedFileSystem.getShareById.useQuery({ project_id: projectId, shareId }, { retry: false })

  if (status === "pending") {
    return <Status status="progress" title={t`Loading Share Details…`} />
  }

  if (status === "error") {
    return <ShareLoadError error={error} onRetry={() => void refetch()} />
  }

  return (
    <>
      <ContentHeader title={getSharedFileSystemDisplayName(share)} projectId={projectId} />
      <ShareDetailsView
        share={share}
        projectId={projectId}
        activeTab={activeTab}
        onTabChange={onTabChange}
        openedPanel={openedPanel}
        onOpenPanel={onOpenPanel}
        onClosePanel={onClosePanel}
      />
    </>
  )
}
