import { useLingui } from "@lingui/react/macro"
import { trpcReact } from "@/client/trpcClient"
import { Status } from "@cloudoperators/juno-ui-components"
import { SharedFileSystemPanelLoadError } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/SharedFileSystemPanelLoadError"
import { ShareServerDetailsView } from "./ShareServerDetailsView"

// A server opened on a share network it does not belong to is shown as not found
const NOT_FOUND = { data: { code: "NOT_FOUND" } }

interface ShareServerPanelContentProps {
  projectId: string
  shareNetworkId: string
  shareServerId: string
}

/** Content of the share-server Panel on a share network page. */
export function ShareServerPanelContent({ projectId, shareNetworkId, shareServerId }: ShareServerPanelContentProps) {
  const { t } = useLingui()

  const {
    data: shareServer,
    status,
    error,
    refetch,
  } = trpcReact.sharedFileSystem.getShareServerById.useQuery({ project_id: projectId, shareServerId }, { retry: false })

  if (status === "pending") {
    return <Status status="progress" title={t`Loading Share Server Details…`} />
  }

  const renderError = (loadError: unknown) => (
    <SharedFileSystemPanelLoadError
      error={loadError}
      onRetry={() => void refetch()}
      notFoundTitle={t`Share Server Not Found`}
      notFoundDescription={t`This share server does not exist or is not accessible in this project.`}
      forbiddenDescription={t`You do not have the required permissions to view this share server.`}
      errorTitle={t`Error Loading Share Server`}
      errorDescription={t`The share server could not be loaded. Try again.`}
    />
  )

  if (status === "error") return renderError(error)
  if (shareServer.share_network_id !== shareNetworkId) return renderError(NOT_FOUND)

  return <ShareServerDetailsView shareServer={shareServer} />
}
