import { useLingui } from "@lingui/react/macro"
import {
  Button,
  PopupMenu,
  PopupMenuItem,
  PopupMenuOptions,
  PopupMenuSectionSeparator,
  PopupMenuToggle,
} from "@cloudoperators/juno-ui-components"
import type { SwiftPermissions } from "../hooks/useSwiftPermissions"

export type ContainerModalType =
  | "manageAccess"
  | "editMetadata"
  | "configureVersioning"
  | "configureStaticWebsite"
  | "emptyContainer"
  | "deleteContainer"

interface ContainerHeaderActionsProps {
  permissions: SwiftPermissions
  onOpenModal: (modal: ContainerModalType) => void
}

export const ContainerHeaderActions = ({ permissions, onOpenModal }: ContainerHeaderActionsProps) => {
  const { t } = useLingui()

  return (
    <PopupMenu>
      <PopupMenuToggle as="div">
        <Button icon="moreVert" title={t`Container actions`} aria-label={t`Container actions`} />
      </PopupMenuToggle>
      <PopupMenuOptions>
        {permissions.canUpdateAcls && (
          <PopupMenuItem
            label={t`Manage Access`}
            onClick={() => onOpenModal("manageAccess")}
            data-testid="container-actions-manage-access"
          />
        )}
        {permissions.canUpdateContainer && (
          <PopupMenuItem
            label={t`Edit/Preview Metadata`}
            onClick={() => onOpenModal("editMetadata")}
            data-testid="container-actions-edit-metadata"
          />
        )}
        {permissions.canUpdateContainer && (
          <PopupMenuItem
            label={t`Configure Versioning`}
            onClick={() => onOpenModal("configureVersioning")}
            data-testid="container-actions-configure-versioning"
          />
        )}
        {permissions.canUpdateContainer && (
          <PopupMenuItem
            label={t`Configure Static Website`}
            onClick={() => onOpenModal("configureStaticWebsite")}
            data-testid="container-actions-configure-static-website"
          />
        )}
        {permissions.canEmptyContainer && (
          <PopupMenuItem
            label={t`Empty Container`}
            onClick={() => onOpenModal("emptyContainer")}
            data-testid="container-actions-empty"
          />
        )}
        {permissions.canDeleteContainer && (
          <>
            <PopupMenuSectionSeparator />
            <PopupMenuItem
              label={t`Delete Container`}
              onClick={() => onOpenModal("deleteContainer")}
              data-testid="container-actions-delete"
            />
          </>
        )}
      </PopupMenuOptions>
    </PopupMenu>
  )
}
