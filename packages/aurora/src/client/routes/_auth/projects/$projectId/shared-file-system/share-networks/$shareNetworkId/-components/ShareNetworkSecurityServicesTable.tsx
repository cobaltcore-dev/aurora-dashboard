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
import type { SecurityService } from "@/server/SharedFileSystem/types/securityService"
import { useProjectId } from "@/client/hooks"
import { EMPTY_VALUE } from "@/client/components/TwoColumnDescriptionList"
import { StatusLabel } from "@/client/components/StatusLabel"
import { parseManilaTimestamp } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/shareListUtils"
import {
  getSecurityServiceTypeLabel,
  sortSecurityServices,
} from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/securityServiceUtils"
import { SharedFileSystemUnauthorizedRedirect } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/SharedFileSystemUnauthorizedRedirect"
import { NameIdCell } from "@/client/components/NameIdCell"

const COLUMN_COUNT = 7

interface ShareNetworkSecurityServicesTableProps {
  /** The share network whose tab this is: security services open under it, so the breadcrumb leads back */
  shareNetworkId: string
  /** The share this share network was opened from: security services then open under it, so the breadcrumb leads back through that share */
  viaShareId?: string
  securityServices: SecurityService[]
  isLoading: boolean
  error: { message?: string; data?: { code?: string } | null } | null
  canListSecurityServices: boolean
  onRetry: () => void
}

interface SecurityServiceRowProps {
  shareNetworkId: string
  viaShareId?: string
  securityService: SecurityService
}

const SecurityServiceRow = ({ shareNetworkId, viaShareId, securityService }: SecurityServiceRowProps) => {
  const { t } = useLingui()
  const navigate = useNavigate()
  const projectId = useProjectId()

  const typeLabel = getSecurityServiceTypeLabel(securityService.type) ?? EMPTY_VALUE
  const createdLabel = parseManilaTimestamp(securityService.created_at)?.toLocaleString() ?? EMPTY_VALUE

  const navigateToDetailsPage = () => {
    if (viaShareId) {
      navigate({
        to: "/projects/$projectId/shared-file-system/shares/$shareId/share-network/$shareNetworkId/security-services/$securityServiceId",
        params: { projectId, shareId: viaShareId, shareNetworkId, securityServiceId: securityService.id },
      })
    } else {
      navigate({
        to: "/projects/$projectId/shared-file-system/share-networks/$shareNetworkId/security-services/$securityServiceId",
        params: { projectId, shareNetworkId, securityServiceId: securityService.id },
      })
    }
  }

  return (
    <DataGridRow
      data-testid={`share-network-security-service-row-${securityService.id}`}
      onClick={navigateToDetailsPage}
    >
      {/* Status */}
      <DataGridCell>
        <StatusLabel value={securityService.status} />
      </DataGridCell>

      {/* Name / ID */}
      <DataGridCell className="wrap-anywhere">
        <NameIdCell name={securityService.name} id={securityService.id} />
      </DataGridCell>

      {/* Type */}
      <DataGridCell>{typeLabel}</DataGridCell>

      {/* DNS IP */}
      <DataGridCell>
        <span className="break-all">{securityService.dns_ip?.trim() || EMPTY_VALUE}</span>
      </DataGridCell>

      {/* Server */}
      <DataGridCell>
        <span className="break-all">{securityService.server?.trim() || EMPTY_VALUE}</span>
      </DataGridCell>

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

export const ShareNetworkSecurityServicesTable = ({
  shareNetworkId,
  viaShareId,
  securityServices,
  isLoading,
  error,
  canListSecurityServices,
  onRetry,
}: ShareNetworkSecurityServicesTableProps) => {
  const { t } = useLingui()

  return (
    <Stack direction="vertical" className="juno-pattern-datagrid-outer">
      <DataGrid
        columns={COLUMN_COUNT}
        minContentColumns={[6]}
        cellVerticalAlignment="top"
        data-testid="share-network-security-services-table"
      >
        <DataGridRow>
          <DataGridHeadCell>
            <Trans>Status</Trans>
          </DataGridHeadCell>
          <DataGridHeadCell>
            <Trans>Name / ID</Trans>
          </DataGridHeadCell>
          <DataGridHeadCell>
            <Trans>Type</Trans>
          </DataGridHeadCell>
          <DataGridHeadCell>
            <Trans>DNS IP</Trans>
          </DataGridHeadCell>
          <DataGridHeadCell>
            <Trans>Server</Trans>
          </DataGridHeadCell>
          <DataGridHeadCell>
            <Trans>Created</Trans>
          </DataGridHeadCell>
          <DataGridHeadCell></DataGridHeadCell>
        </DataGridRow>

        {/* DT-7: State rows */}
        {!canListSecurityServices || error?.data?.code === "FORBIDDEN" ? (
          <DataGridRow>
            <DataGridCell colSpan={COLUMN_COUNT}>
              <Message variant="info" title={t`Insufficient Permissions`}>
                {t`You do not have the required permissions to view the security services of this share network.`}
              </Message>
            </DataGridCell>
          </DataGridRow>
        ) : isLoading ? (
          <DataGridRow>
            <DataGridCell colSpan={COLUMN_COUNT}>
              <Status status="progress" title={t`Loading Security Services…`} />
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
                title={t`Failed to Load Security Services`}
                body={t`The security services could not be loaded.`}
                action={<Button size="xs" label={t`Try Again`} onClick={onRetry} />}
              />
            </DataGridCell>
          </DataGridRow>
        ) : securityServices.length === 0 ? (
          <DataGridRow>
            <DataGridCell colSpan={COLUMN_COUNT}>
              <Status
                status="empty"
                title={t`No Security Services`}
                body={t`This share network has no security services.`}
              />
            </DataGridCell>
          </DataGridRow>
        ) : (
          sortSecurityServices(securityServices).map((service) => (
            <SecurityServiceRow
              key={service.id}
              shareNetworkId={shareNetworkId}
              viaShareId={viaShareId}
              securityService={service}
            />
          ))
        )}
      </DataGrid>
    </Stack>
  )
}
