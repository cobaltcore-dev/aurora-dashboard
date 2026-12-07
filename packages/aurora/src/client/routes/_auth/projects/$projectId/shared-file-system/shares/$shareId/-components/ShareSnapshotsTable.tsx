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
import type { ShareSnapshot } from "@/server/SharedFileSystem/types/snapshot"
import { useProjectId } from "@/client/hooks"
import { StatusLabel } from "@/client/components/StatusLabel"
import { EMPTY_VALUE } from "@/client/components/TwoColumnDescriptionList"
import { sortShareSnapshots } from "./shareDetailUtils"
import { parseManilaTimestamp } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/shareListUtils"
import { SharedFileSystemUnauthorizedRedirect } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/SharedFileSystemUnauthorizedRedirect"
import { NameIdCell } from "@/client/components/NameIdCell"

const COLUMN_COUNT = 5

interface ShareSnapshotsTableProps {
  /** The share whose Snapshots tab this is: snapshots open under it, so the breadcrumb leads back */
  shareId: string
  snapshots: ShareSnapshot[]
  isLoading: boolean
  error: { message?: string; data?: { code?: string } | null } | null
  canListSnapshots: boolean
  onRetry: () => void
}

interface ShareSnapshotRowProps {
  shareId: string
  snapshot: ShareSnapshot
}

const ShareSnapshotRow = ({ shareId, snapshot }: ShareSnapshotRowProps) => {
  const { t } = useLingui()
  const navigate = useNavigate()
  const projectId = useProjectId()

  const navigateToDetailsPage = () => {
    navigate({
      to: "/projects/$projectId/shared-file-system/shares/$shareId/snapshots/$snapshotId",
      params: { projectId, shareId, snapshotId: snapshot.id },
    })
  }

  const createdDate = parseManilaTimestamp(snapshot.created_at)
  const createdLabel = createdDate?.toLocaleString() ?? EMPTY_VALUE

  return (
    <DataGridRow data-testid={`share-snapshot-row-${snapshot.id}`} onClick={navigateToDetailsPage}>
      {/* Status */}
      <DataGridCell>
        <StatusLabel value={snapshot.status} />
      </DataGridCell>

      {/* Name / ID */}
      <DataGridCell className="wrap-anywhere">
        <NameIdCell name={snapshot.name} id={snapshot.id} />
      </DataGridCell>

      {/* Size (GiB) */}
      <DataGridCell>{snapshot.size ?? EMPTY_VALUE}</DataGridCell>

      {/* Created */}
      <DataGridCell>{createdLabel}</DataGridCell>

      {/* Actions */}
      <DataGridCell onClick={(e) => e.stopPropagation()}>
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

export const ShareSnapshotsTable = ({
  shareId,
  snapshots,
  isLoading,
  error,
  canListSnapshots,
  onRetry,
}: ShareSnapshotsTableProps) => {
  const { t } = useLingui()

  return (
    <Stack direction="vertical" className="juno-pattern-datagrid-outer">
      <DataGrid
        columns={COLUMN_COUNT}
        minContentColumns={[4]}
        cellVerticalAlignment="top"
        data-testid="share-snapshots-table"
      >
        <DataGridRow>
          <DataGridHeadCell>
            <Trans>Status</Trans>
          </DataGridHeadCell>
          <DataGridHeadCell>
            <Trans>Name / ID</Trans>
          </DataGridHeadCell>
          <DataGridHeadCell>
            <Trans>Size (GiB)</Trans>
          </DataGridHeadCell>
          <DataGridHeadCell>
            <Trans>Created</Trans>
          </DataGridHeadCell>
          <DataGridHeadCell></DataGridHeadCell>
        </DataGridRow>

        {/* DT-7: State rows */}
        {!canListSnapshots || error?.data?.code === "FORBIDDEN" ? (
          <DataGridRow>
            <DataGridCell colSpan={COLUMN_COUNT}>
              <Message variant="info" title={t`Insufficient Permissions`}>
                {t`You do not have the required permissions to view the snapshots of this share.`}
              </Message>
            </DataGridCell>
          </DataGridRow>
        ) : isLoading ? (
          <DataGridRow>
            <DataGridCell colSpan={COLUMN_COUNT}>
              <Status status="progress" title={t`Loading Snapshots…`} />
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
                title={t`Failed to Load Snapshots`}
                body={t`The snapshots could not be loaded.`}
                action={<Button size="xs" label={t`Try Again`} onClick={onRetry} />}
              />
            </DataGridCell>
          </DataGridRow>
        ) : snapshots.length === 0 ? (
          <DataGridRow>
            <DataGridCell colSpan={COLUMN_COUNT}>
              <Status status="empty" title={t`No Snapshots for This Share`} body={t`This share has no snapshots.`} />
            </DataGridCell>
          </DataGridRow>
        ) : (
          sortShareSnapshots(snapshots).map((snapshot) => (
            <ShareSnapshotRow key={snapshot.id} shareId={shareId} snapshot={snapshot} />
          ))
        )}
      </DataGrid>
    </Stack>
  )
}
