import { Panel, PanelBody } from "@cloudoperators/juno-ui-components"
import { trpcReact } from "@/client/trpcClient"
import { useSharedFileSystemPermissions } from "@/client/hooks/useSharedFileSystemPermissions"
import { getSharedFileSystemDisplayName } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/shareListUtils"
import type { ShareNetworkDetails } from "@/server/SharedFileSystem/types/shareNetwork"
import { usePanelFocus, type OpenedPanel } from "@/client/hooks/usePanelState"
import { SHARED_FILE_SYSTEM_PANEL_CLASS_NAME } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/sharedFileSystemPanelUtils"
import { ShareNetworkSubnetPanelContent } from "./ShareNetworkSubnetPanelContent"
import { SecurityServicePanelContent } from "./SecurityServicePanelContent"
import { ShareServerPanelContent } from "./ShareServerPanelContent"
import { isSecurityServiceInShareNetwork, type ShareNetworkPanelKind } from "./shareNetworkDetailUtils"

interface ShareNetworkDetailPanelProps {
  projectId: string
  shareNetwork: ShareNetworkDetails
  openedPanel?: OpenedPanel<ShareNetworkPanelKind>
  onClose: () => void
}

/**
 * The one Panel of a share network detail page (Juno's Panel has a fixed element id, so two on a page
 * would clash). Its content follows `openedPanel`: a subnet, a share server or a security
 * service. Subnets and share servers have no name, so the heading is the ID; a security service shows its
 * name once it is confirmed to belong to this share network.
 */
export function ShareNetworkDetailPanel({
  projectId,
  shareNetwork,
  openedPanel,
  onClose,
}: ShareNetworkDetailPanelProps) {
  const focusRef = usePanelFocus(!!openedPanel)
  const permissions = useSharedFileSystemPermissions(projectId)
  const isSecurityServicePanel = openedPanel?.kind === "security-service"

  // Same cache entries as the Panel content
  const { data: securityService } = trpcReact.sharedFileSystem.getSecurityServiceById.useQuery(
    { project_id: projectId, securityServiceId: openedPanel?.id ?? "" },
    { retry: false, enabled: isSecurityServicePanel && permissions.canReadSecurityServices }
  )
  const { data: shareNetworkServices } = trpcReact.sharedFileSystem.listSecurityServices.useQuery(
    { project_id: projectId, shareNetworkId: shareNetwork.id },
    { retry: false, enabled: isSecurityServicePanel && permissions.canListSecurityServices }
  )

  const heading =
    isSecurityServicePanel &&
    securityService &&
    isSecurityServiceInShareNetwork(shareNetworkServices, openedPanel.id) === true
      ? getSharedFileSystemDisplayName(securityService)
      : openedPanel?.id

  return (
    <Panel
      size="large"
      className={SHARED_FILE_SYSTEM_PANEL_CLASS_NAME}
      opened={!!openedPanel}
      closeable
      onClose={onClose}
      heading={heading}
    >
      <PanelBody>
        {openedPanel && (
          <div ref={focusRef} tabIndex={-1}>
            {openedPanel.kind === "subnet" && (
              <ShareNetworkSubnetPanelContent
                key={openedPanel.id}
                projectId={projectId}
                shareNetwork={shareNetwork}
                subnetId={openedPanel.id}
              />
            )}
            {openedPanel.kind === "share-server" && (
              <ShareServerPanelContent
                key={openedPanel.id}
                projectId={projectId}
                shareNetworkId={shareNetwork.id}
                shareServerId={openedPanel.id}
              />
            )}
            {openedPanel.kind === "security-service" && (
              <SecurityServicePanelContent
                key={openedPanel.id}
                projectId={projectId}
                shareNetworkId={shareNetwork.id}
                securityServiceId={openedPanel.id}
              />
            )}
          </div>
        )}
      </PanelBody>
    </Panel>
  )
}
