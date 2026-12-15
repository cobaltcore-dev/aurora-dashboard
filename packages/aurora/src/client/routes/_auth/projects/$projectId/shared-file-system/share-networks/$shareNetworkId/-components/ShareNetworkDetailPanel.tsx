import { Panel, PanelBody } from "@cloudoperators/juno-ui-components"
import type { ShareNetworkDetails } from "@/server/SharedFileSystem/types/shareNetwork"
import { usePanelFocus, type OpenedPanel } from "@/client/hooks/usePanelState"
import { ShareNetworkSubnetPanelContent } from "./ShareNetworkSubnetPanelContent"
import { ShareServerPanelContent } from "./ShareServerPanelContent"
import type { ShareNetworkPanelKind } from "./shareNetworkDetailUtils"

interface ShareNetworkDetailPanelProps {
  projectId: string
  shareNetwork: ShareNetworkDetails
  openedPanel?: OpenedPanel<ShareNetworkPanelKind>
  onClose: () => void
}

/**
 * The one Panel of a share network detail page (Juno's Panel has a fixed element id, so two on a page
 * would clash). Its content follows `openedPanel`: a subnet or a share server. Neither has a name, so
 * the heading is the ID.
 */
export function ShareNetworkDetailPanel({
  projectId,
  shareNetwork,
  openedPanel,
  onClose,
}: ShareNetworkDetailPanelProps) {
  const focusRef = usePanelFocus(!!openedPanel)

  return (
    <Panel size="large" opened={!!openedPanel} closeable onClose={onClose} heading={openedPanel?.id}>
      <PanelBody>
        {openedPanel && (
          <div ref={focusRef} tabIndex={-1}>
            {openedPanel.kind === "subnet" ? (
              <ShareNetworkSubnetPanelContent
                key={openedPanel.id}
                projectId={projectId}
                shareNetwork={shareNetwork}
                subnetId={openedPanel.id}
              />
            ) : (
              <ShareServerPanelContent
                key={openedPanel.id}
                projectId={projectId}
                shareNetworkId={shareNetwork.id}
                shareServerId={openedPanel.id}
              />
            )}
          </div>
        )}
      </PanelBody>
    </Panel>
  )
}
