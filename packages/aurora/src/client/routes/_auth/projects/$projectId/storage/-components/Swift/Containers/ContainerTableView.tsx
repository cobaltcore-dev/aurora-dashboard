import { useEffect, useState } from "react"
import { useNavigate, useParams } from "@tanstack/react-router"
import {
  Button,
  Checkbox,
  DataGrid,
  DataGridHeadCell,
  DataGridRow,
  DataGridCell,
  PopupMenu,
  PopupMenuItem,
  PopupMenuOptions,
  PopupMenuSectionSeparator,
  PopupMenuToggle,
  Status,
} from "@cloudoperators/juno-ui-components"
import { Trans, useLingui } from "@lingui/react/macro"
import { ContainerSummary } from "@/server/Storage/types/swift"
import { formatBytesBinary } from "@/client/utils/formatBytes"
import { formatSwiftDate } from "@/client/utils/formatSwiftDate"
import { useVirtualizedTableBody } from "@/client/hooks/useVirtualizedTableBody"
import type { SwiftPermissions } from "../hooks/useSwiftPermissions"
import { CreateContainerModal } from "./CreateContainerModal"
import { EmptyContainerModal } from "./EmptyContainerModal"
import { DeleteContainerModal } from "./DeleteContainerModal"
import { EditContainerMetadataModal } from "./EditContainerMetadataModal"
import { ManageContainerAccessModal } from "./ManageContainerAccessModal"
import { ConfigureVersioningModal } from "./ConfigureVersioningModal"
import { ConfigureStaticWebsiteModal } from "./ConfigureStaticWebsiteModal"

interface ContainerTableViewProps {
  containers: ContainerSummary[]
  createModalOpen: boolean
  setCreateModalOpen: (open: boolean) => void
  maxContainerNameLength?: number
  existingContainers?: ContainerSummary[]
  onCreateSuccess: (containerName: string) => void
  onCreatePartialSuccess: (containerName: string, reason: string) => void
  onCreateContainerError?: (containerName: string, errorMessage: string) => void
  onEmptySuccess: (containerName: string, deletedCount: number) => void
  onEmptyError: (containerName: string, errorMessage: string) => void
  onDeleteSuccess: (containerName: string) => void
  onDeleteError: (containerName: string, errorMessage: string) => void
  onPropertiesSuccess: (containerName: string) => void
  onPropertiesError?: (containerName: string, errorMessage: string) => void
  onAclSuccess: (containerName: string) => void
  onAclError: (containerName: string, errorMessage: string) => void
  onVersioningSuccess: (containerName: string) => void
  onVersioningError: (containerName: string, errorMessage: string) => void
  onStaticWebsiteSuccess: (containerName: string) => void
  onStaticWebsiteError: (containerName: string, errorMessage: string) => void
  selectedContainers: string[]
  setSelectedContainers: (containers: string[]) => void
  permissions: SwiftPermissions
  // When false, the row-selection column (header checkbox + per-row checkboxes)
  // is dropped entirely and the grid renders one fewer column. Defaults to true
  // so existing callers that don't pass it keep the selectable layout.
  hasAnyBulkAction?: boolean
}

export const ContainerTableView = ({
  containers,
  createModalOpen,
  setCreateModalOpen,
  maxContainerNameLength,
  existingContainers = [],
  onCreateSuccess,
  onCreatePartialSuccess,
  onCreateContainerError,
  onEmptySuccess,
  onEmptyError,
  onDeleteSuccess,
  onDeleteError,
  onPropertiesSuccess,
  onPropertiesError,
  onAclSuccess,
  onAclError,
  onVersioningSuccess,
  onVersioningError,
  onStaticWebsiteSuccess,
  onStaticWebsiteError,
  selectedContainers,
  setSelectedContainers,
  permissions,
  hasAnyBulkAction = true,
}: ContainerTableViewProps) => {
  const { projectId, provider, storageType } = useParams({
    from: "/_auth/projects/$projectId/storage/$provider/$storageType/",
  })

  const { t } = useLingui()
  const navigate = useNavigate()

  const [scrollbarWidth, setScrollbarWidth] = useState(0)
  const [emptyModalContainer, setEmptyModalContainer] = useState<ContainerSummary | null>(null)
  const [deleteModalContainer, setDeleteModalContainer] = useState<ContainerSummary | null>(null)
  const [propertiesModalContainer, setPropertiesModalContainer] = useState<ContainerSummary | null>(null)
  const [accessControlModalContainer, setAccessControlModalContainer] = useState<ContainerSummary | null>(null)
  const [versioningModalContainer, setVersioningModalContainer] = useState<ContainerSummary | null>(null)
  const [staticWebsiteModalContainer, setStaticWebsiteModalContainer] = useState<ContainerSummary | null>(null)

  // Height measured from the space actually left below the table, plus a
  // virtualizer that stays silent until that height is known.
  const {
    ref: tableBodyRef,
    elementRef: parentRef,
    height: bodyHeight,
    virtualItems,
    totalSize,
    measureElement,
  } = useVirtualizedTableBody({ count: containers.length })

  // Calculate scrollbar width
  useEffect(() => {
    if (parentRef.current) {
      const width = parentRef.current.offsetWidth - parentRef.current.clientWidth
      setScrollbarWidth(width)
    }
  }, [containers.length, bodyHeight])

  const handleSelectContainer = (containerName: string) => {
    if (selectedContainers.includes(containerName)) {
      setSelectedContainers(selectedContainers.filter((name) => name !== containerName))
    } else {
      setSelectedContainers([...selectedContainers, containerName])
    }
  }

  // Column count and template depend on whether the selection column is shown.
  // With selection: checkbox, name, count, last modified, size, actions menu (6).
  // Without selection: the leading 40px checkbox column is dropped (5).
  const columnCount = hasAnyBulkAction ? 6 : 5
  const gridColumnTemplate = hasAnyBulkAction
    ? "40px minmax(200px, 2fr) minmax(100px, 1fr) minmax(180px, 2fr) minmax(100px, 1fr) 60px"
    : "minmax(200px, 2fr) minmax(100px, 1fr) minmax(180px, 2fr) minmax(100px, 1fr) 60px"

  return (
    <>
      <div className="relative">
        {/* Table Header with scrollbar padding */}
        <div style={{ paddingRight: `${scrollbarWidth}px` }}>
          <DataGrid
            columns={columnCount}
            gridColumnTemplate={gridColumnTemplate}
            className="containers"
            data-testid="containers-table-header"
          >
            <DataGridRow>
              {hasAnyBulkAction && <DataGridHeadCell />}
              <DataGridHeadCell>
                <Trans>Container Name</Trans>
              </DataGridHeadCell>
              <DataGridHeadCell>
                <Trans>Object Count</Trans>
              </DataGridHeadCell>
              <DataGridHeadCell>
                <Trans>Last Modified</Trans>
              </DataGridHeadCell>
              <DataGridHeadCell>
                <Trans>Total Size</Trans>
              </DataGridHeadCell>
              <DataGridHeadCell style={{ marginRight: `-${scrollbarWidth}px` }} />
            </DataGridRow>

            {(!containers || containers.length === 0) && (
              <DataGridRow>
                <DataGridCell colSpan={columnCount}>
                  <Status
                    status="empty"
                    title={t`No containers found`}
                    body={t`There are no containers available with the current search criteria. Try adjusting your search term.`}
                  />
                </DataGridCell>
              </DataGridRow>
            )}
          </DataGrid>
        </div>

        {/* Virtualized Table Body — sized to the space actually left below the
            table, so banners above it shrink the table instead of growing the
            page. */}
        <div
          ref={tableBodyRef}
          className="overflow-auto"
          style={{ height: `${bodyHeight ?? 0}px` }}
          data-testid="containers-table-body"
        >
          <DataGrid
            columns={columnCount}
            gridColumnTemplate={gridColumnTemplate}
            style={{
              height: `${totalSize}px`,
              width: "100%",
              position: "relative",
            }}
          >
            {virtualItems.map((virtualRow) => {
              const container = containers[virtualRow.index]
              const isSelected = selectedContainers.includes(container.name)

              const handleRowNavigate = () =>
                navigate({
                  to: "/projects/$projectId/storage/$provider/$storageType/$containerName/objects",
                  params: { projectId, provider, storageType, containerName: container.name },
                })

              return (
                <DataGridRow
                  key={container.name}
                  data-index={virtualRow.index}
                  ref={measureElement}
                  style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    width: "100%",
                    transform: `translateY(${virtualRow.start}px)`,
                    display: "grid",
                    gridTemplateColumns: gridColumnTemplate,
                    alignItems: "stretch",
                  }}
                  data-testid={`container-row-${container.name}`}
                  tabIndex={0}
                  onClick={handleRowNavigate}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault()
                      handleRowNavigate()
                    }
                  }}
                >
                  {hasAnyBulkAction && (
                    <DataGridCell
                      onClick={(e) => e.stopPropagation()}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.stopPropagation()
                        }
                      }}
                    >
                      <Checkbox
                        checked={isSelected}
                        onChange={() => handleSelectContainer(container.name)}
                        data-testid={`select-container-${container.name}`}
                      />
                    </DataGridCell>
                  )}
                  <DataGridCell className="min-w-0 overflow-hidden">
                    <span className="block truncate" title={container.name}>
                      {container.name}
                    </span>
                  </DataGridCell>
                  <DataGridCell>{container.count.toLocaleString()}</DataGridCell>
                  <DataGridCell>{formatSwiftDate(container.last_modified) ?? t`N/A`}</DataGridCell>
                  <DataGridCell>{formatBytesBinary(container.bytes)}</DataGridCell>
                  <DataGridCell onClick={(e) => e.stopPropagation()}>
                    <PopupMenu>
                      <PopupMenuToggle as="div">
                        <Button
                          icon="moreVert"
                          title={t`Container actions`}
                          aria-label={t`Container actions`}
                          className="!bg-transparent"
                        />
                      </PopupMenuToggle>
                      <PopupMenuOptions>
                        {permissions.canUpdateAcls && (
                          <PopupMenuItem
                            label={t`Manage Access`}
                            onClick={() => setAccessControlModalContainer(container)}
                            data-testid={`access-control-action-${container.name}`}
                          />
                        )}
                        <PopupMenuItem
                          label={permissions.canUpdateContainer ? t`Edit/Preview Metadata` : t`Preview Metadata`}
                          onClick={() => setPropertiesModalContainer(container)}
                          data-testid={`properties-action-${container.name}`}
                        />
                        {permissions.canUpdateContainer && (
                          <PopupMenuItem
                            label={t`Configure Versioning`}
                            onClick={() => setVersioningModalContainer(container)}
                            data-testid={`versioning-action-${container.name}`}
                          />
                        )}
                        {permissions.canUpdateContainer && (
                          <PopupMenuItem
                            label={t`Configure Static Website`}
                            onClick={() => setStaticWebsiteModalContainer(container)}
                            data-testid={`static-website-action-${container.name}`}
                          />
                        )}
                        {permissions.canEmptyContainer && (
                          <PopupMenuItem
                            label={t`Empty Container`}
                            onClick={() => setEmptyModalContainer(container)}
                            data-testid={`empty-action-${container.name}`}
                          />
                        )}
                        {permissions.canDeleteContainer && (
                          <>
                            <PopupMenuSectionSeparator />
                            <PopupMenuItem
                              label={t`Delete Container`}
                              onClick={() => setDeleteModalContainer(container)}
                              data-testid={`delete-action-${container.name}`}
                            />
                          </>
                        )}
                      </PopupMenuOptions>
                    </PopupMenu>
                  </DataGridCell>
                </DataGridRow>
              )
            })}
          </DataGrid>
        </div>
      </div>

      <CreateContainerModal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onSuccess={onCreateSuccess}
        onPartialSuccess={onCreatePartialSuccess}
        onError={onCreateContainerError}
        maxContainerNameLength={maxContainerNameLength}
        existingContainers={existingContainers}
      />

      <EmptyContainerModal
        isOpen={emptyModalContainer !== null}
        container={emptyModalContainer}
        onClose={() => setEmptyModalContainer(null)}
        onSuccess={onEmptySuccess}
        onError={onEmptyError}
      />

      <DeleteContainerModal
        isOpen={deleteModalContainer !== null}
        container={deleteModalContainer}
        onClose={() => setDeleteModalContainer(null)}
        onSuccess={onDeleteSuccess}
        onError={onDeleteError}
      />

      <EditContainerMetadataModal
        isOpen={propertiesModalContainer !== null}
        container={propertiesModalContainer}
        onClose={() => setPropertiesModalContainer(null)}
        onSuccess={onPropertiesSuccess}
        onError={onPropertiesError}
        readOnly={!permissions.canUpdateContainer}
      />

      <ManageContainerAccessModal
        isOpen={accessControlModalContainer !== null}
        container={accessControlModalContainer}
        onClose={() => setAccessControlModalContainer(null)}
        onSuccess={onAclSuccess}
        onError={onAclError}
      />

      <ConfigureVersioningModal
        isOpen={versioningModalContainer !== null}
        container={versioningModalContainer}
        onClose={() => setVersioningModalContainer(null)}
        onSuccess={onVersioningSuccess}
        onError={onVersioningError}
      />

      <ConfigureStaticWebsiteModal
        isOpen={staticWebsiteModalContainer !== null}
        container={staticWebsiteModalContainer}
        onClose={() => setStaticWebsiteModalContainer(null)}
        onSuccess={onStaticWebsiteSuccess}
        onError={onStaticWebsiteError}
      />
    </>
  )
}
