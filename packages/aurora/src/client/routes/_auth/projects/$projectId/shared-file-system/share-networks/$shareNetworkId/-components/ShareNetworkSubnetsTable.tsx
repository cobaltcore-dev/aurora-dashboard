import { useNavigate } from "@tanstack/react-router"
import { Trans, useLingui } from "@lingui/react/macro"
import {
  DataGrid,
  DataGridCell,
  DataGridHeadCell,
  DataGridRow,
  PopupMenu,
  PopupMenuItem,
  PopupMenuOptions,
  Stack,
  Status,
} from "@cloudoperators/juno-ui-components"
import ClipboardText from "@/client/components/ClipboardText"
import { EMPTY_VALUE } from "@/client/components/TwoColumnDescriptionList"
import { useProjectId } from "@/client/hooks"
import type { ShareNetworkSubnetDetails } from "@/server/SharedFileSystem/types/shareNetwork"
import { SharedFileSystemIdLink } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/SharedFileSystemIdLink"
import { NeutronSubnetValue } from "./NeutronSubnetValue"
import { useNetworksAvailable } from "./useNetworksAvailable"

const COLUMN_COUNT = 9

interface ShareNetworkSubnetsTableProps {
  /** The share network whose tab this is: subnets open under it, so the breadcrumb leads back */
  shareNetworkId: string
  /** The share this share network was opened from: subnets then open under it, so the breadcrumb leads back through that share */
  viaShareId?: string
  subnets: ShareNetworkSubnetDetails[]
}

interface SubnetRowProps {
  shareNetworkId: string
  viaShareId?: string
  subnet: ShareNetworkSubnetDetails
  networksAvailable: boolean
}

const SubnetRow = ({ shareNetworkId, viaShareId, subnet, networksAvailable }: SubnetRowProps) => {
  const { t } = useLingui()
  const navigate = useNavigate()
  const projectId = useProjectId()
  const subnetId = subnet.id

  // The legacy (≤ 2.50) shape carries no subnet ID: such a row has nothing to open
  const navigateToDetailsPage = subnetId
    ? () => {
        if (viaShareId) {
          navigate({
            to: "/projects/$projectId/shared-file-system/shares/$shareId/share-network/$shareNetworkId/subnets/$subnetId",
            params: { projectId, shareId: viaShareId, shareNetworkId, subnetId },
          })
        } else {
          navigate({
            to: "/projects/$projectId/shared-file-system/share-networks/$shareNetworkId/subnets/$subnetId",
            params: { projectId, shareNetworkId, subnetId },
          })
        }
      }
    : undefined

  return (
    <DataGridRow data-testid={`share-network-subnet-row-${subnetId ?? "no-id"}`} onClick={navigateToDetailsPage}>
      {/* Share Network Subnet ID */}
      <DataGridCell>
        {subnetId ? <ClipboardText text={subnetId} className="wrap-anywhere" /> : EMPTY_VALUE}
      </DataGridCell>

      {/* Neutron Network */}
      <DataGridCell>
        {subnet.neutron_net_id ? (
          <SharedFileSystemIdLink
            target="network"
            id={subnet.neutron_net_id}
            name={subnet.neutron_net_name}
            projectId={projectId}
            linkable={networksAvailable}
          />
        ) : (
          EMPTY_VALUE
        )}
      </DataGridCell>

      {/* Neutron Subnet */}
      <DataGridCell>
        {subnet.neutron_subnet_id ? (
          <NeutronSubnetValue id={subnet.neutron_subnet_id} name={subnet.neutron_subnet_name} />
        ) : (
          EMPTY_VALUE
        )}
      </DataGridCell>

      {/* Availability Zone */}
      <DataGridCell>{subnet.availability_zone || EMPTY_VALUE}</DataGridCell>

      {/* CIDR */}
      <DataGridCell>{subnet.cidr ? <span className="break-all">{subnet.cidr}</span> : EMPTY_VALUE}</DataGridCell>

      {/* IP Version */}
      <DataGridCell>{subnet.ip_version ?? EMPTY_VALUE}</DataGridCell>

      {/* Gateway */}
      <DataGridCell>{subnet.gateway ? <span className="break-all">{subnet.gateway}</span> : EMPTY_VALUE}</DataGridCell>

      {/* Network Type */}
      <DataGridCell>{subnet.network_type || EMPTY_VALUE}</DataGridCell>

      {/* Actions */}
      <DataGridCell onClick={(e) => e.stopPropagation()}>
        {navigateToDetailsPage && (
          <PopupMenu>
            <PopupMenuOptions>
              <PopupMenuItem
                label={t`Show Details`}
                onClick={(e) => {
                  e.stopPropagation()
                  navigateToDetailsPage()
                }}
              />
            </PopupMenuOptions>
          </PopupMenu>
        )}
      </DataGridCell>
    </DataGridRow>
  )
}

export const ShareNetworkSubnetsTable = ({ shareNetworkId, viaShareId, subnets }: ShareNetworkSubnetsTableProps) => {
  const { t } = useLingui()
  const networksAvailable = useNetworksAvailable()

  return (
    <Stack direction="vertical" className="juno-pattern-datagrid-outer">
      <DataGrid
        columns={COLUMN_COUNT}
        minContentColumns={[8]}
        cellVerticalAlignment="top"
        data-testid="share-network-subnets-table"
      >
        <DataGridRow>
          <DataGridHeadCell>
            <Trans>Share Network Subnet ID</Trans>
          </DataGridHeadCell>
          <DataGridHeadCell>
            <Trans>Neutron Network</Trans>
          </DataGridHeadCell>
          <DataGridHeadCell>
            <Trans>Neutron Subnet</Trans>
          </DataGridHeadCell>
          <DataGridHeadCell>
            <Trans>Availability Zone</Trans>
          </DataGridHeadCell>
          <DataGridHeadCell>
            <Trans>CIDR</Trans>
          </DataGridHeadCell>
          <DataGridHeadCell>
            <Trans>IP Version</Trans>
          </DataGridHeadCell>
          <DataGridHeadCell>
            <Trans>Gateway</Trans>
          </DataGridHeadCell>
          <DataGridHeadCell>
            <Trans>Network Type</Trans>
          </DataGridHeadCell>
          <DataGridHeadCell></DataGridHeadCell>
        </DataGridRow>

        {subnets.length === 0 ? (
          <DataGridRow>
            <DataGridCell colSpan={COLUMN_COUNT}>
              <Status status="empty" title={t`No Subnets`} body={t`This share network has no subnets.`} />
            </DataGridCell>
          </DataGridRow>
        ) : (
          subnets.map((subnet, index) => (
            <SubnetRow
              key={subnet.id ?? `subnet-${index}`}
              shareNetworkId={shareNetworkId}
              viaShareId={viaShareId}
              subnet={subnet}
              networksAvailable={networksAvailable}
            />
          ))
        )}
      </DataGrid>
    </Stack>
  )
}
