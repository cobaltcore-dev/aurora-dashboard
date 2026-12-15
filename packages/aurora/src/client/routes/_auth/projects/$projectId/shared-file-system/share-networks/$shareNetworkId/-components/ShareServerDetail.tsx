import { useLingui } from "@lingui/react/macro"
import { Status } from "@cloudoperators/juno-ui-components"
import { trpcReact } from "@/client/trpcClient"
import { useSetBreadcrumb } from "@/client/hooks/useSetBreadcrumb"
import { ContentHeader } from "@/client/components/ContentHeader/ContentHeader"
import { SharedFileSystemDetailLoadError } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/SharedFileSystemDetailLoadError"
import { ShareServerDetailsView } from "./ShareServerDetailsView"

interface ShareServerLoadErrorProps {
  error: unknown
  onRetry: () => void
}

/**
 * Error state for the share server details, shared by the route error component and the query error state.
 */
export function ShareServerLoadError({ error, onRetry }: ShareServerLoadErrorProps) {
  const { t } = useLingui()
  return (
    <SharedFileSystemDetailLoadError
      error={error}
      onRetry={onRetry}
      backTarget="share-networks"
      notFoundTitle={t`Share Server Not Found`}
      notFoundDescription={t`This share server does not exist or is not accessible in this project.`}
      forbiddenDescription={t`You do not have the required permissions to view this share server.`}
      errorTitle={t`Error Loading Share Server`}
      errorDescription={t`The share server could not be loaded. Try again.`}
    />
  )
}

interface ShareServerDetailProps {
  projectId: string
  shareNetworkId: string
  shareServerId: string
  routeId: string
}

export function ShareServerDetail({ projectId, shareNetworkId, shareServerId, routeId }: ShareServerDetailProps) {
  const { t } = useLingui()

  const {
    data: shareServer,
    status,
    error,
    refetch,
  } = trpcReact.sharedFileSystem.getShareServerById.useQuery({ project_id: projectId, shareServerId }, { retry: false })

  // A share server has no name: the crumb is its ID
  useSetBreadcrumb(routeId, shareServerId)

  if (status === "pending") {
    return <Status status="progress" title={t`Loading Share Server Details…`} />
  }

  if (status === "error") {
    return <ShareServerLoadError error={error} onRetry={() => void refetch()} />
  }

  // A server opened under a share network it does not belong to has no canonical address to redirect to
  if (shareServer.share_network_id !== shareNetworkId) {
    return <ShareServerLoadError error={{ data: { code: "NOT_FOUND" } }} onRetry={() => void refetch()} />
  }

  return (
    <>
      <ContentHeader title={shareServerId} projectId={projectId} />
      <ShareServerDetailsView shareServer={shareServer} />
    </>
  )
}
