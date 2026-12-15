import { Fragment, useState } from "react"
import { useNavigate } from "@tanstack/react-router"
import { useLingui } from "@lingui/react/macro"
import { trpcReact } from "@/client/trpcClient"
import {
  Status,
  Stack,
  DataGrid,
  DataGridRow,
  DataGridHeadCell,
  DataGridCell,
  DescriptionList,
  DescriptionTerm,
  DescriptionDefinition,
  Button,
  PopupMenu,
  PopupMenuToggle,
  PopupMenuItem,
  PopupMenuOptions,
} from "@cloudoperators/juno-ui-components"
import { ContentHeader } from "@/client/components/ContentHeader/ContentHeader"
import { type DetailListItem } from "@/client/components/TwoColumnDescriptionList"
import ClipboardText from "@/client/components/ClipboardText"
import { uuidFromRef } from "@/client/routes/_auth/projects/$projectId/authorization/key-manager/-components/keyManagerUtils"
import { StatusLabel } from "@/client/components/StatusLabel"
import { useKeyManagerPermissions } from "@/client/routes/_auth/projects/$projectId/authorization/key-manager/-components/useKeyManagerPermissions"
import { DeleteContainerModal } from "./DeleteContainerModal"

interface ContainerDetailsViewProps {
  projectId: string
  containerId: string
}

export function ContainerDetailsView({ projectId, containerId }: ContainerDetailsViewProps) {
  const { t } = useLingui()
  const navigate = useNavigate()
  const [showDelete, setShowDelete] = useState(false)
  const { permissions, isLoading: permissionsLoading } = useKeyManagerPermissions(projectId, [
    "key-manager:containers:get",
    "key-manager:containers:delete",
  ])
  const canGet = permissions["key-manager:containers:get"]
  const canDelete = permissions["key-manager:containers:delete"]
  const {
    data: container,
    isLoading,
    isError,
    error,
  } = trpcReact.keyManager.getContainer.useQuery(
    {
      project_id: projectId,
      containerId,
    },
    { enabled: canGet }
  )

  if (permissionsLoading) return null
  if (!canGet)
    return (
      <Status
        status="error"
        title={t`Access Denied`}
        body={t`You do not have the necessary permissions to view this Container.`}
      />
    )
  if (isLoading) return <Status status="progress" title={t`Loading Container...`} />
  if (isError) return <Status status="error" title={error?.message ?? t`Failed to Load Container`} />
  if (!container) return <Status status="empty" title={t`Container Not Found`} />

  const detailItems: DetailListItem[] = [
    { label: t`Name`, value: container.name ?? "- -" },
    { label: t`ID`, value: <ClipboardText text={containerId} /> },
    { label: t`Status`, value: <StatusLabel value={container.status} /> },
    { label: t`Reference`, value: <ClipboardText text={container.container_ref} /> },
    { label: t`Type`, value: container.type },
    { label: t`Created`, value: new Date(container.created).toLocaleString() },
    { label: t`Updated`, value: new Date(container.updated).toLocaleString() },
  ]

  const showSecretDetails = (secretId: string) => {
    void navigate({
      to: "/projects/$projectId/authorization/key-manager/secrets/$secretId",
      params: { projectId, secretId },
      state: { crosslink: true },
    })
  }

  const goToList = () =>
    void navigate({ to: "/projects/$projectId/authorization/key-manager/containers", params: { projectId } })

  return (
    <>
      <ContentHeader
        title={container.name ?? containerId}
        projectId={projectId}
        actions={
          canDelete ? (
            <PopupMenu>
              <PopupMenuToggle as="div">
                <Button icon="moreVert" title={t`Container actions`} aria-label={t`Container actions`} />
              </PopupMenuToggle>
              <PopupMenuOptions>
                <PopupMenuItem label={t`Delete Container`} onClick={() => setShowDelete(true)} />
              </PopupMenuOptions>
            </PopupMenu>
          ) : undefined
        }
      />

      <Stack direction="vertical" gap="6" className="mt-6">
        <Stack direction="vertical" gap="2">
          <h2>{t`General Container Data`}</h2>
          <DescriptionList>
            {detailItems.map((item, i) => (
              <Fragment key={item.id ?? i}>
                <DescriptionTerm>{item.label}</DescriptionTerm>
                <DescriptionDefinition>{item.value ?? "- -"}</DescriptionDefinition>
              </Fragment>
            ))}
          </DescriptionList>
        </Stack>

        <Stack direction="vertical" gap="2">
          <h2>{t`Secrets`}</h2>
          <DataGrid columns={2} minContentColumns={[1]}>
            <DataGridRow>
              <DataGridHeadCell>{t`Name / ID`}</DataGridHeadCell>
              <DataGridHeadCell>{""}</DataGridHeadCell>
            </DataGridRow>
            {container.secret_refs.length > 0 ? (
              container.secret_refs.map((ref) => {
                const secretId = uuidFromRef(ref.secret_ref)
                return (
                  <DataGridRow
                    key={ref.secret_ref}
                    onClick={() => showSecretDetails(secretId)}
                    className="cursor-pointer"
                  >
                    <DataGridCell>
                      <div>{ref.name || "- -"}</div>
                      <div className="text-xs opacity-60">
                        <ClipboardText text={secretId} />
                      </div>
                    </DataGridCell>
                    <DataGridCell onClick={(e: React.MouseEvent) => e.stopPropagation()} className="items-end pr-0">
                      <PopupMenu>
                        <PopupMenuToggle as="div">
                          <Button
                            icon="moreVert"
                            title={t`Secret actions`}
                            aria-label={t`Secret actions`}
                            className="!bg-transparent"
                          />
                        </PopupMenuToggle>
                        <PopupMenuOptions>
                          <PopupMenuItem label={t`Show Details`} onClick={() => showSecretDetails(secretId)} />
                        </PopupMenuOptions>
                      </PopupMenu>
                    </DataGridCell>
                  </DataGridRow>
                )
              })
            ) : (
              <DataGridRow>
                <DataGridCell colSpan={2}>
                  <Status status="empty" title={t`No Secrets in This Container`} />
                </DataGridCell>
              </DataGridRow>
            )}
          </DataGrid>
        </Stack>
      </Stack>

      {showDelete && (
        <DeleteContainerModal
          projectId={projectId}
          container={container}
          onClose={() => setShowDelete(false)}
          onDeleted={goToList}
        />
      )}
    </>
  )
}
