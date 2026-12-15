import { useLingui } from "@lingui/react/macro"
import { trpcReact } from "@/client/trpcClient"
import { ContentHeading, Stack, TabBar, TabBarItem } from "@cloudoperators/juno-ui-components"
import type { ShareNetworkDetails } from "@/server/SharedFileSystem/types/shareNetwork"
import ClipboardText from "@/client/components/ClipboardText"
import { StatusLabel } from "@/client/components/StatusLabel"
import { type DetailListItem } from "@/client/components/TwoColumnDescriptionList"
import { SharedFileSystemDescriptionList } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/SharedFileSystemDescriptionList"
import { useSharedFileSystemPermissions } from "@/client/hooks/useSharedFileSystemPermissions"
import { parseManilaTimestamp } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/shareListUtils"
import { ShareNetworkSubnetsTable } from "./ShareNetworkSubnetsTable"
import { ShareNetworkSecurityServicesTable } from "./ShareNetworkSecurityServicesTable"
import { ShareNetworkShareServersTable } from "./ShareNetworkShareServersTable"
import type { OpenedPanel } from "@/client/hooks/usePanelState"
import { ShareNetworkDetailPanel } from "./ShareNetworkDetailPanel"
import {
  isShareNetworkDetailsTab,
  type ShareNetworkDetailsTab,
  type ShareNetworkPanelKind,
} from "./shareNetworkDetailUtils"

interface ShareNetworkDetailsViewProps {
  shareNetwork: ShareNetworkDetails
  projectId: string
  /** The share this share network was opened from: security services then open under it, so the breadcrumb leads back through that share */
  viaShareId?: string
  activeTab: ShareNetworkDetailsTab
  onTabChange: (tab: ShareNetworkDetailsTab) => void
  openedPanel?: OpenedPanel<ShareNetworkPanelKind>
  onOpenPanel: (kind: ShareNetworkPanelKind, id: string) => void
  onClosePanel: () => void
}

export function ShareNetworkDetailsView({
  shareNetwork,
  projectId,
  viaShareId,
  activeTab,
  onTabChange,
  openedPanel,
  onOpenPanel,
  onClosePanel,
}: ShareNetworkDetailsViewProps) {
  const { t } = useLingui()
  const permissions = useSharedFileSystemPermissions(projectId)

  // Eager security-services query that starts on mount, whatever the active tab
  const {
    data: securityServices = [],
    isLoading: isLoadingSecurityServices,
    error: securityServicesError,
    refetch: refetchSecurityServices,
  } = trpcReact.sharedFileSystem.listSecurityServices.useQuery(
    { project_id: projectId, shareNetworkId: shareNetwork.id },
    { enabled: permissions.canListSecurityServices, retry: false }
  )

  // Eager share-servers query, same as above
  const {
    data: shareServers = [],
    isLoading: isLoadingShareServers,
    error: shareServersError,
    refetch: refetchShareServers,
  } = trpcReact.sharedFileSystem.listShareServers.useQuery(
    { project_id: projectId, shareNetworkId: shareNetwork.id },
    { enabled: permissions.canListShareServers, retry: false }
  )

  // Dates
  const createdDate = parseManilaTimestamp(shareNetwork.created_at)
  const updatedDate = parseManilaTimestamp(shareNetwork.updated_at)

  const basicInfoItems: DetailListItem[] = [
    { label: t`ID`, value: <ClipboardText text={shareNetwork.id} /> },
    { label: t`Name`, value: shareNetwork.name },
    { label: t`Status`, value: <StatusLabel value={shareNetwork.status} /> },
    { label: t`Description`, value: shareNetwork.description },
    { label: t`Created`, value: createdDate?.toLocaleString() },
    { label: t`Updated`, value: updatedDate?.toLocaleString() },
  ]

  const tabLabels: Record<ShareNetworkDetailsTab, string> = {
    subnets: t`Subnets`,
    "security-services": t`Security Services`,
    "share-servers": t`Share Servers`,
  }

  return (
    <Stack direction="vertical" gap="6" className="mt-6">
      <Stack direction="vertical" gap="2">
        <ContentHeading>{t`General Share Network Data`}</ContentHeading>
        <SharedFileSystemDescriptionList items={basicInfoItems} />
      </Stack>

      <Stack direction="vertical" gap="4">
        {/* TabBar keeps its own active item once a tab is clicked, so activeItem keeps it in sync with
            the URL. `active` only covers the first render, before activeItem is applied. */}
        <TabBar
          appearance="tabs"
          ariaLabel={t`Share network detail sections`}
          activeItem={activeTab}
          onActiveItemChange={(value) => isShareNetworkDetailsTab(value) && onTabChange(value)}
        >
          <TabBarItem label={tabLabels.subnets} value="subnets" active={activeTab === "subnets"} />
          <TabBarItem
            label={tabLabels["security-services"]}
            value="security-services"
            active={activeTab === "security-services"}
          />
          <TabBarItem label={tabLabels["share-servers"]} value="share-servers" active={activeTab === "share-servers"} />
        </TabBar>

        {activeTab === "subnets" && (
          <ShareNetworkSubnetsTable
            onOpenSubnet={(subnetId) => onOpenPanel("subnet", subnetId)}
            subnets={shareNetwork.share_network_subnets ?? []}
          />
        )}

        {activeTab === "security-services" && (
          <ShareNetworkSecurityServicesTable
            shareNetworkId={shareNetwork.id}
            viaShareId={viaShareId}
            securityServices={securityServices}
            isLoading={isLoadingSecurityServices}
            error={securityServicesError}
            canListSecurityServices={permissions.canListSecurityServices}
            onRetry={() => void refetchSecurityServices()}
          />
        )}

        {activeTab === "share-servers" && (
          <ShareNetworkShareServersTable
            onOpenShareServer={(shareServerId) => onOpenPanel("share-server", shareServerId)}
            shareServers={shareServers}
            isLoading={isLoadingShareServers}
            error={shareServersError}
            canListShareServers={permissions.canListShareServers}
            onRetry={() => void refetchShareServers()}
          />
        )}
      </Stack>

      <ShareNetworkDetailPanel
        projectId={projectId}
        shareNetwork={shareNetwork}
        openedPanel={openedPanel}
        onClose={onClosePanel}
      />
    </Stack>
  )
}
