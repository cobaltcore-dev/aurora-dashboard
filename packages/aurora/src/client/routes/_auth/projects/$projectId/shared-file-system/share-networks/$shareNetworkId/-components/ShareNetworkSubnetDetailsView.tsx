import { useLingui } from "@lingui/react/macro"
import { ContentHeading, Stack } from "@cloudoperators/juno-ui-components"
import type { ShareNetworkSubnetDetails } from "@/server/SharedFileSystem/types/shareNetwork"
import ClipboardText from "@/client/components/ClipboardText"
import { type DetailListItem } from "@/client/components/TwoColumnDescriptionList"
import { SharedFileSystemDescriptionList } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/SharedFileSystemDescriptionList"
import { parseManilaTimestamp } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/shareListUtils"
import { SharedFileSystemIdLink } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/SharedFileSystemIdLink"
import { NeutronSubnetValue } from "./NeutronSubnetValue"
import { useNetworksAvailable } from "./useNetworksAvailable"

interface ShareNetworkSubnetDetailsViewProps {
  subnet: ShareNetworkSubnetDetails
  projectId: string
}

export function ShareNetworkSubnetDetailsView({ subnet, projectId }: ShareNetworkSubnetDetailsViewProps) {
  const { t } = useLingui()
  const networksAvailable = useNetworksAvailable()

  const items: DetailListItem[] = [
    { label: t`ID`, value: subnet.id ? <ClipboardText text={subnet.id} /> : undefined },
    { label: t`Availability Zone`, value: subnet.availability_zone },
    { label: t`CIDR`, value: subnet.cidr },
    { label: t`IP Version`, value: subnet.ip_version },
    { label: t`Gateway`, value: subnet.gateway },
    { label: t`Network Type`, value: subnet.network_type },
    { label: t`MTU`, value: subnet.mtu },
    { label: t`Segmentation ID`, value: subnet.segmentation_id },
    {
      label: t`Neutron Network`,
      value: subnet.neutron_net_id ? (
        <SharedFileSystemIdLink
          target="network"
          id={subnet.neutron_net_id}
          name={subnet.neutron_net_name}
          projectId={projectId}
          linkable={networksAvailable}
        />
      ) : undefined,
    },
    {
      label: t`Neutron Subnet`,
      value: subnet.neutron_subnet_id ? (
        <NeutronSubnetValue id={subnet.neutron_subnet_id} name={subnet.neutron_subnet_name} />
      ) : undefined,
    },
    { label: t`Created`, value: parseManilaTimestamp(subnet.created_at)?.toLocaleString() },
    { label: t`Updated`, value: parseManilaTimestamp(subnet.updated_at)?.toLocaleString() },
  ]

  return (
    <Stack direction="vertical" gap="2" className="mt-6">
      <ContentHeading>{t`General Subnet Data`}</ContentHeading>
      <SharedFileSystemDescriptionList items={items} />
    </Stack>
  )
}
