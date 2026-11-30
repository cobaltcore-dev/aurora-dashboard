import { Link } from "@tanstack/react-router"
import { Trans, useLingui } from "@lingui/react/macro"
import {
  Button,
  DataGrid,
  DataGridCell,
  DataGridHeadCell,
  DataGridRow,
  Stack,
  Status,
} from "@cloudoperators/juno-ui-components"
import type { SecurityService } from "@/server/SharedFileSystem/types/securityService"
import { useProjectId } from "@/client/hooks"
import { EMPTY_VALUE } from "@/client/components/TwoColumnDescriptionList"
import {
  getSecurityServiceTypeLabel,
  sortSecurityServices,
} from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/securityServiceUtils"
import { SharedFileSystemUnauthorizedRedirect } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/SharedFileSystemUnauthorizedRedirect"
import { NameIdCell, NAME_ID_LINK_CLASS } from "@/client/components/NameIdCell"

const COLUMN_COUNT = 2

interface ShareNetworkSecurityServicesTableProps {
  /** The share network whose tab this is: security services open under it, so the breadcrumb leads back */
  shareNetworkId: string
  /** The share this share network was opened from: security services then open under it, so the breadcrumb leads back through that share */
  viaShareId?: string
  securityServices: SecurityService[]
  isLoading: boolean
  error: { message?: string; data?: { code?: string } | null } | null
  canList: boolean
  onRetry: () => void
}

interface SecurityServiceRowProps {
  shareNetworkId: string
  viaShareId?: string
  securityService: SecurityService
}

const SecurityServiceRow = ({ shareNetworkId, viaShareId, securityService }: SecurityServiceRowProps) => {
  const projectId = useProjectId()

  const typeLabel = getSecurityServiceTypeLabel(securityService.type) ?? EMPTY_VALUE

  return (
    // A cross-link to another resource, as the volume's snapshot sub-table (#1534): only the name links,
    // the row is not clickable and there is no row menu.
    <DataGridRow data-testid={`share-network-security-service-row-${securityService.id}`}>
      {/* Name / ID */}
      <DataGridCell className="wrap-anywhere">
        <NameIdCell
          name={securityService.name}
          id={securityService.id}
          renderLink={(text) =>
            viaShareId ? (
              <Link
                to="/projects/$projectId/shared-file-system/shares/$shareId/share-network/$shareNetworkId/security-services/$securityServiceId"
                params={{ projectId, shareId: viaShareId, shareNetworkId, securityServiceId: securityService.id }}
                className={NAME_ID_LINK_CLASS}
              >
                {text}
              </Link>
            ) : (
              <Link
                to="/projects/$projectId/shared-file-system/share-networks/$shareNetworkId/security-services/$securityServiceId"
                params={{ projectId, shareNetworkId, securityServiceId: securityService.id }}
                className={NAME_ID_LINK_CLASS}
              >
                {text}
              </Link>
            )
          }
        />
      </DataGridCell>

      {/* Type */}
      <DataGridCell>{typeLabel}</DataGridCell>
    </DataGridRow>
  )
}

export const ShareNetworkSecurityServicesTable = ({
  shareNetworkId,
  viaShareId,
  securityServices,
  isLoading,
  error,
  canList,
  onRetry,
}: ShareNetworkSecurityServicesTableProps) => {
  const { t } = useLingui()

  return (
    <Stack direction="vertical" className="juno-pattern-datagrid-outer">
      <DataGrid columns={COLUMN_COUNT} cellVerticalAlignment="top" data-testid="share-network-security-services-table">
        <DataGridRow>
          <DataGridHeadCell>
            <Trans>Name / ID</Trans>
          </DataGridHeadCell>
          <DataGridHeadCell>
            <Trans>Type</Trans>
          </DataGridHeadCell>
        </DataGridRow>

        {/* DT-7: State rows */}
        {!canList || error?.data?.code === "FORBIDDEN" ? (
          <DataGridRow>
            <DataGridCell colSpan={COLUMN_COUNT}>
              <Status
                status="error"
                title={t`Access Denied`}
                body={t`You don't have permission to view the security services of this share network.`}
              />
            </DataGridCell>
          </DataGridRow>
        ) : isLoading ? (
          <DataGridRow>
            <DataGridCell colSpan={COLUMN_COUNT}>
              <Status status="progress" title={t`Loading Security Services...`} />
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
