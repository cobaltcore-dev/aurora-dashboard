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
import { isShareNetworkDetailsTab, type ShareNetworkDetailsTab } from "./shareNetworkDetailUtils"

interface ShareNetworkDetailsViewProps {
  shareNetwork: ShareNetworkDetails
  projectId: string
  /** The share this share network was opened from: subnets and security services then open under it, so the breadcrumb leads back through that share */
  viaShareId?: string
  activeTab: ShareNetworkDetailsTab
  onTabChange: (tab: ShareNetworkDetailsTab) => void
}

export function ShareNetworkDetailsView({
  shareNetwork,
  projectId,
  viaShareId,
  activeTab,
  onTabChange,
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
        </TabBar>

        {activeTab === "subnets" && (
          <ShareNetworkSubnetsTable
            shareNetworkId={shareNetwork.id}
            viaShareId={viaShareId}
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
      </Stack>
    </Stack>
  )
}
