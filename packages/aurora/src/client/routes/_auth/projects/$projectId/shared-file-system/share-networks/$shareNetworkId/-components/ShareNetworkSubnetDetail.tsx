import { useLingui } from "@lingui/react/macro"
import { Status } from "@cloudoperators/juno-ui-components"
import { trpcReact } from "@/client/trpcClient"
import { useSetBreadcrumb } from "@/client/hooks/useSetBreadcrumb"
import { ContentHeader } from "@/client/components/ContentHeader/ContentHeader"
import { SharedFileSystemDetailLoadError } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/SharedFileSystemDetailLoadError"
import { ShareNetworkLoadError } from "./ShareNetworkDetail"
import { ShareNetworkSubnetDetailsView } from "./ShareNetworkSubnetDetailsView"

interface ShareNetworkSubnetDetailProps {
  projectId: string
  shareNetworkId: string
  subnetId: string
  routeId: string
}

/**
 * A subnet of a share network. Manila returns the subnets inline with the share network, so the page
 * reads them from the same query (and cache entry) as the share network detail: no extra request.
 */
export function ShareNetworkSubnetDetail({
  projectId,
  shareNetworkId,
  subnetId,
  routeId,
}: ShareNetworkSubnetDetailProps) {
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

  // A subnet has no name: the crumb is its ID
  useSetBreadcrumb(routeId, subnetId)

  if (status === "pending") {
    return <Status status="progress" title={t`Loading Subnet Details...`} />
  }

  if (status === "error") {
    return <ShareNetworkLoadError error={error} onRetry={() => void refetch()} />
  }

  const subnet = shareNetwork.share_network_subnets?.find((item) => item.id === subnetId)

  if (!subnet) {
    return (
      <SharedFileSystemDetailLoadError
        error={{ data: { code: "NOT_FOUND" } }}
        onRetry={() => void refetch()}
        backTarget="share-networks"
        notFoundTitle={t`Subnet Not Found`}
        notFoundDescription={t`This subnet does not exist in this share network.`}
        forbiddenDescription=""
        errorTitle=""
        errorDescription=""
      />
    )
  }

  return (
    <>
      <ContentHeader title={subnetId} projectId={projectId} />
      <ShareNetworkSubnetDetailsView subnet={subnet} projectId={projectId} />
    </>
  )
}
