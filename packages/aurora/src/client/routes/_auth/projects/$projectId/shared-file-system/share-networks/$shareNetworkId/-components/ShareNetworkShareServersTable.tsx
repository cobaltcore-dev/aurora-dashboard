import { useNavigate } from "@tanstack/react-router"
import { Trans, useLingui } from "@lingui/react/macro"
import {
  Button,
  DataGrid,
  DataGridCell,
  DataGridHeadCell,
  DataGridRow,
  Message,
  PopupMenu,
  PopupMenuItem,
  PopupMenuOptions,
  Stack,
  Status,
} from "@cloudoperators/juno-ui-components"
import type { ShareServer } from "@/server/SharedFileSystem/types/shareServer"
import { useProjectId } from "@/client/hooks"
import ClipboardText from "@/client/components/ClipboardText"
import { EMPTY_VALUE } from "@/client/components/TwoColumnDescriptionList"
import { StatusLabel } from "@/client/components/StatusLabel"
import { parseManilaTimestamp } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/shareListUtils"
import { SharedFileSystemUnauthorizedRedirect } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/SharedFileSystemUnauthorizedRedirect"
import { sortShareServers } from "./shareNetworkDetailUtils"

const COLUMN_COUNT = 6

interface ShareNetworkShareServersTableProps {
  /** The share network whose tab this is: share servers open under it, so the breadcrumb leads back */
  shareNetworkId: string
  /** The share this share network was opened from: share servers then open under it, so the breadcrumb leads back through that share */
  viaShareId?: string
  shareServers: ShareServer[]
  isLoading: boolean
  error: { message?: string; data?: { code?: string } | null } | null
  canListShareServers: boolean
  onRetry: () => void
}

interface ShareServerRowProps {
  shareNetworkId: string
  viaShareId?: string
  shareServer: ShareServer
}

const ShareServerRow = ({ shareNetworkId, viaShareId, shareServer }: ShareServerRowProps) => {
  const { t } = useLingui()
  const navigate = useNavigate()
  const projectId = useProjectId()

  const updatedLabel = parseManilaTimestamp(shareServer.updated_at)?.toLocaleString() ?? EMPTY_VALUE

  const navigateToDetailsPage = () => {
    if (viaShareId) {
      navigate({
        to: "/projects/$projectId/shared-file-system/shares/$shareId/share-network/$shareNetworkId/share-servers/$shareServerId",
        params: { projectId, shareId: viaShareId, shareNetworkId, shareServerId: shareServer.id },
      })
    } else {
      navigate({
        to: "/projects/$projectId/shared-file-system/share-networks/$shareNetworkId/share-servers/$shareServerId",
        params: { projectId, shareNetworkId, shareServerId: shareServer.id },
      })
    }
  }

  return (
    <DataGridRow data-testid={`share-network-share-server-row-${shareServer.id}`} onClick={navigateToDetailsPage}>
      {/* Status */}
      <DataGridCell>
        <StatusLabel value={shareServer.status} />
      </DataGridCell>

      {/* ID */}
      <DataGridCell>
        <ClipboardText text={shareServer.id} className="wrap-anywhere" />
      </DataGridCell>

      {/* Host */}
      <DataGridCell>
        <span className="break-all">{shareServer.host?.trim() || EMPTY_VALUE}</span>
      </DataGridCell>

      {/* Share Network Subnet ID */}
      <DataGridCell>
        {shareServer.share_network_subnet_id ? (
          <ClipboardText text={shareServer.share_network_subnet_id} className="wrap-anywhere" />
        ) : (
          EMPTY_VALUE
        )}
      </DataGridCell>

      {/* Updated */}
      <DataGridCell>{updatedLabel}</DataGridCell>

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

export const ShareNetworkShareServersTable = ({
  shareNetworkId,
  viaShareId,
  shareServers,
  isLoading,
  error,
  canListShareServers,
  onRetry,
}: ShareNetworkShareServersTableProps) => {
  const { t } = useLingui()

  return (
    <Stack direction="vertical" className="juno-pattern-datagrid-outer">
      <DataGrid columns={COLUMN_COUNT} minContentColumns={[5]} data-testid="share-network-share-servers-table">
        <DataGridRow>
          <DataGridHeadCell>
            <Trans>Status</Trans>
          </DataGridHeadCell>
          <DataGridHeadCell>
            <Trans>ID</Trans>
          </DataGridHeadCell>
          <DataGridHeadCell>
            <Trans>Host</Trans>
          </DataGridHeadCell>
          <DataGridHeadCell>
            <Trans>Share Network Subnet ID</Trans>
          </DataGridHeadCell>
          <DataGridHeadCell>
            <Trans>Updated</Trans>
          </DataGridHeadCell>
          <DataGridHeadCell></DataGridHeadCell>
        </DataGridRow>

        {/* DT-7: State rows */}
        {!canListShareServers || error?.data?.code === "FORBIDDEN" ? (
          <DataGridRow>
            <DataGridCell colSpan={COLUMN_COUNT}>
              <Message variant="info" title={t`Insufficient Permissions`}>
                {t`You do not have the required permissions to view the share servers of this share network.`}
              </Message>
            </DataGridCell>
          </DataGridRow>
        ) : isLoading ? (
          <DataGridRow>
            <DataGridCell colSpan={COLUMN_COUNT}>
              <Status status="progress" title={t`Loading Share Servers…`} />
            </DataGridCell>
          </DataGridRow>
        ) : error?.data?.code === "UNAUTHORIZED" ? (
          <DataGridRow>
            <DataGridCell colSpan={COLUMN_COUNT}>
              <SharedFileSystemUnauthorizedRedirect />
            </DataGridCell>
          </DataGridRow>
        ) : error ? (
          <DataGridRow>
            <DataGridCell colSpan={COLUMN_COUNT}>
              <Status
                status="error"
                title={t`Failed to Load Share Servers`}
                body={t`The share servers could not be loaded.`}
                action={<Button size="xs" label={t`Try Again`} onClick={onRetry} />}
              />
            </DataGridCell>
          </DataGridRow>
        ) : shareServers.length === 0 ? (
          <DataGridRow>
            <DataGridCell colSpan={COLUMN_COUNT}>
              <Status status="empty" title={t`No Share Servers`} body={t`This share network has no share servers.`} />
            </DataGridCell>
          </DataGridRow>
        ) : (
          sortShareServers(shareServers).map((server) => (
            <ShareServerRow
              key={server.id}
              shareNetworkId={shareNetworkId}
              viaShareId={viaShareId}
              shareServer={server}
            />
          ))
        )}
      </DataGrid>
    </Stack>
  )
}
