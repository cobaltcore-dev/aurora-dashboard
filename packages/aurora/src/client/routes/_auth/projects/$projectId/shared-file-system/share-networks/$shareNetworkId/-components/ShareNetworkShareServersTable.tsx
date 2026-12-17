import { Trans, useLingui } from "@lingui/react/macro"
import {
  Button,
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
import type { ShareServer } from "@/server/SharedFileSystem/types/shareServer"
import ClipboardText from "@/client/components/ClipboardText"
import { EMPTY_VALUE } from "@/client/components/TwoColumnDescriptionList"
import { StatusLabel } from "@/client/components/StatusLabel"
import { parseManilaTimestamp } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/utils/shareListUtils"
import { SharedFileSystemUnauthorizedRedirect } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/SharedFileSystemUnauthorizedRedirect"
import { sortShareServers } from "./shareNetworkDetailUtils"

const COLUMN_COUNT = 6

interface ShareNetworkShareServersTableProps {
  /** Opens the share server's detail Panel on the share network page (row click and "Show Details") */
  onOpenShareServer: (shareServerId: string) => void
  shareServers: ShareServer[]
  isLoading: boolean
  error: { message?: string; data?: { code?: string } | null } | null
  canListShareServers: boolean
  onRetry: () => void
}

interface ShareServerRowProps {
  onOpenShareServer: (shareServerId: string) => void
  shareServer: ShareServer
}

const ShareServerRow = ({ onOpenShareServer, shareServer }: ShareServerRowProps) => {
  const { t } = useLingui()

  const updatedLabel = parseManilaTimestamp(shareServer.updated_at)?.toLocaleString() ?? EMPTY_VALUE

  const openDetails = () => onOpenShareServer(shareServer.id)

  return (
    <DataGridRow data-testid={`share-network-share-server-row-${shareServer.id}`} onClick={openDetails}>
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
                openDetails()
              }}
            />
          </PopupMenuOptions>
        </PopupMenu>
      </DataGridCell>
    </DataGridRow>
  )
}

export const ShareNetworkShareServersTable = ({
  onOpenShareServer,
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
              <Status
                status="error"
                title={t`Insufficient Permissions`}
                body={t`You do not have the required permissions to view the share servers of this share network.`}
              />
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
            <ShareServerRow key={server.id} onOpenShareServer={onOpenShareServer} shareServer={server} />
          ))
        )}
      </DataGrid>
    </Stack>
  )
}
