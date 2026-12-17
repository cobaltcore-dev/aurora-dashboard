import { useNavigate } from "@tanstack/react-router"
import { useLingui } from "@lingui/react/macro"
import {
  DataGridCell,
  DataGridRow,
  PopupMenu,
  PopupMenuItem,
  PopupMenuOptions,
} from "@cloudoperators/juno-ui-components"
import type { SecurityService } from "@/server/SharedFileSystem/types/securityService"
import { useProjectId } from "@/client/hooks"
import { EMPTY_VALUE } from "@/client/components/TwoColumnDescriptionList"
import { StatusLabel } from "@/client/components/StatusLabel"
import { getSecurityServiceTypeLabel } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/utils/securityServiceUtils"
import { parseManilaTimestamp } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/utils/shareListUtils"
import { NameIdCell } from "@/client/components/NameIdCell"

interface SecurityServiceTableRowProps {
  securityService: SecurityService
}

export const SecurityServiceTableRow = ({ securityService }: SecurityServiceTableRowProps) => {
  const { t } = useLingui()
  const navigate = useNavigate()
  const projectId = useProjectId()

  const navigateToDetailsPage = () => {
    navigate({
      to: "/projects/$projectId/shared-file-system/security-services/$securityServiceId",
      params: { projectId, securityServiceId: securityService.id },
    })
  }

  // Type
  const typeLabel = getSecurityServiceTypeLabel(securityService.type) ?? EMPTY_VALUE

  // Created
  const createdDate = parseManilaTimestamp(securityService.created_at)
  const createdLabel = createdDate?.toLocaleString() ?? EMPTY_VALUE

  return (
    <DataGridRow data-testid={`security-service-row-${securityService.id}`} onClick={navigateToDetailsPage}>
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
