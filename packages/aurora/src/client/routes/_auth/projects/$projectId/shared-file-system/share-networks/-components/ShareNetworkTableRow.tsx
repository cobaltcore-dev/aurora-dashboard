import { useNavigate } from "@tanstack/react-router"
import { useLingui } from "@lingui/react/macro"
import {
  DataGridCell,
  DataGridRow,
  PopupMenu,
  PopupMenuItem,
  PopupMenuOptions,
} from "@cloudoperators/juno-ui-components"
import type { ShareNetwork } from "@/server/SharedFileSystem/types/shareNetwork"
import { useProjectId } from "@/client/hooks"
import { EMPTY_VALUE } from "@/client/components/TwoColumnDescriptionList"
import { StatusLabel } from "@/client/components/StatusLabel"
import { parseManilaTimestamp } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/utils/shareListUtils"
import { NameIdCell } from "@/client/components/NameIdCell"
import { getSubnetCount } from "./utils/shareNetworkListUtils"

interface ShareNetworkTableRowProps {
  shareNetwork: ShareNetwork
}

export const ShareNetworkTableRow = ({ shareNetwork }: ShareNetworkTableRowProps) => {
  const { t } = useLingui()
  const navigate = useNavigate()
  const projectId = useProjectId()

  const navigateToDetailsPage = () => {
    navigate({
      to: "/projects/$projectId/shared-file-system/share-networks/$shareNetworkId",
      params: { projectId, shareNetworkId: shareNetwork.id },
    })
  }

  // Subnet Count
  const subnetCount = getSubnetCount(shareNetwork)
  const subnetCountLabel = subnetCount !== undefined ? String(subnetCount) : EMPTY_VALUE

  // Created
  const createdDate = parseManilaTimestamp(shareNetwork.created_at)
  const createdLabel = createdDate?.toLocaleString() ?? EMPTY_VALUE

  return (
    <DataGridRow data-testid={`share-network-row-${shareNetwork.id}`} onClick={navigateToDetailsPage}>
      {/* Status */}
      <DataGridCell>
        <StatusLabel value={shareNetwork.status} />
      </DataGridCell>

      {/* Name / ID */}
      <DataGridCell className="wrap-anywhere">
        <NameIdCell name={shareNetwork.name} id={shareNetwork.id} />
      </DataGridCell>

      {/* Subnet Count */}
      <DataGridCell>{subnetCountLabel}</DataGridCell>

      {/* Created */}
      <DataGridCell>{createdLabel}</DataGridCell>

      {/* Actions */}
      <DataGridCell onClick={(e) => e.stopPropagation()} className="items-end pr-0">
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
      </DataGridCell>
    </DataGridRow>
  )
}
