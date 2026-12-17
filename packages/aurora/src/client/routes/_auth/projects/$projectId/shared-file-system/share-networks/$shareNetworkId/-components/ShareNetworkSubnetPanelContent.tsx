import { useLingui } from "@lingui/react/macro"
import { Status } from "@cloudoperators/juno-ui-components"
import type { ShareNetworkDetails } from "@/server/SharedFileSystem/types/shareNetwork"
import { ShareNetworkSubnetDetailsView } from "./ShareNetworkSubnetDetailsView"

interface ShareNetworkSubnetPanelContentProps {
  projectId: string
  shareNetwork: ShareNetworkDetails
  subnetId: string
}

/**
 * Content of the subnet Panel. Manila returns the subnets inline with the share network, so they come
 * from the share network the page already has: no request of its own.
 */
export function ShareNetworkSubnetPanelContent({
  projectId,
  shareNetwork,
  subnetId,
}: ShareNetworkSubnetPanelContentProps) {
  const { t } = useLingui()

  const subnet = shareNetwork.share_network_subnets?.find((item) => item.id === subnetId)

  if (!subnet) {
    return (
      <Status
        status="error"
        code={404}
        title={t`Subnet Not Found`}
        body={t`This subnet does not exist in this share network.`}
      />
    )
  }

  return <ShareNetworkSubnetDetailsView subnet={subnet} projectId={projectId} />
}
