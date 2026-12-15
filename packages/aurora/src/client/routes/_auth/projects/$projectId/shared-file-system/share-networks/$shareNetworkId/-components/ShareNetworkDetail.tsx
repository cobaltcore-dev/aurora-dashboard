import { useLingui } from "@lingui/react/macro"
import { trpcReact } from "@/client/trpcClient"
import { Status } from "@cloudoperators/juno-ui-components"
import { ContentHeader } from "@/client/components/ContentHeader/ContentHeader"
import { getSharedFileSystemDisplayName } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/shareListUtils"
import { SharedFileSystemDetailLoadError } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/SharedFileSystemDetailLoadError"
import { ShareNetworkDetailsView } from "./ShareNetworkDetailsView"
import type { OpenedPanel } from "@/client/hooks/usePanelState"
import type { ShareNetworkDetailsTab, ShareNetworkPanelKind } from "./shareNetworkDetailUtils"

interface ShareNetworkLoadErrorProps {
  error: unknown
  onRetry: () => void
}

/**
 * Error state for the share network details, shared by the route error component and the query error state.
 */
export function ShareNetworkLoadError({ error, onRetry }: ShareNetworkLoadErrorProps) {
  const { t } = useLingui()
  return (
    <SharedFileSystemDetailLoadError
      error={error}
      onRetry={onRetry}
      backTarget="share-networks"
      notFoundTitle={t`Share Network Not Found`}
      notFoundDescription={t`This share network does not exist or is not accessible in this project.`}
      forbiddenDescription={t`You do not have the required permissions to view this share network.`}
      errorTitle={t`Error Loading Share Network`}
      errorDescription={t`The share network could not be loaded. Try again.`}
    />
  )
}

interface ShareNetworkDetailProps {
  projectId: string
  shareNetworkId: string
  /** The share this share network was opened from: security services then open under it, so the breadcrumb leads back through that share */
  viaShareId?: string
  activeTab: ShareNetworkDetailsTab
  onTabChange: (tab: ShareNetworkDetailsTab) => void
  openedPanel?: OpenedPanel<ShareNetworkPanelKind>
  onOpenPanel: (kind: ShareNetworkPanelKind, id: string) => void
  onClosePanel: () => void
}

export function ShareNetworkDetail({
  projectId,
  shareNetworkId,
  viaShareId,
  activeTab,
  onTabChange,
  openedPanel,
  onOpenPanel,
  onClosePanel,
}: ShareNetworkDetailProps) {
  const { t } = useLingui()

  const {
    data: shareNetwork,
    status,
    error,
    refetch,
  } = trpcReact.sharedFileSystem.getShareNetworkById.useQuery(
    { project_id: projectId, shareNetworkId },
    { retry: false }
  )

  if (status === "pending") {
    return <Status status="progress" title={t`Loading Share Network Details…`} />
  }

  if (status === "error") {
    return <ShareNetworkLoadError error={error} onRetry={() => void refetch()} />
  }

  return (
    <>
      <ContentHeader title={getSharedFileSystemDisplayName(shareNetwork)} projectId={projectId} />
      <ShareNetworkDetailsView
        shareNetwork={shareNetwork}
        projectId={projectId}
        viaShareId={viaShareId}
        activeTab={activeTab}
        onTabChange={onTabChange}
        openedPanel={openedPanel}
        onOpenPanel={onOpenPanel}
        onClosePanel={onClosePanel}
      />
    </>
  )
}
