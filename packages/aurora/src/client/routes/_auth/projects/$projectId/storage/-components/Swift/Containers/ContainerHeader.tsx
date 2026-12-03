import { useState } from "react"
import { useLoaderData, useNavigate, useParams } from "@tanstack/react-router"
import { useLingui } from "@lingui/react/macro"
import { toast, Status } from "@cloudoperators/juno-ui-components"
import { ContentHeader } from "@/client/components/ContentHeader/ContentHeader"
import { trpcReact } from "@/client/trpcClient"
import type { ContainerSummary } from "@/server/Storage/types/swift"
import type { ContainerProbe } from "../../utils/containerExistence"
import { ContainerHeaderActions, type ContainerModalType } from "./ContainerHeaderActions"
import { useSwiftPermissions } from "../hooks/useSwiftPermissions"
import { ManageContainerAccessModal } from "./ManageContainerAccessModal"
import { EditContainerMetadataModal } from "./EditContainerMetadataModal"
import { ConfigureVersioningModal } from "./ConfigureVersioningModal"
import { ConfigureStaticWebsiteModal } from "./ConfigureStaticWebsiteModal"
import { EmptyContainerModal } from "./EmptyContainerModal"
import { DeleteContainerModal } from "./DeleteContainerModal"
import {
  getContainerAclUpdatedToast,
  getContainerAclUpdateErrorToast,
  getContainerUpdatedToast,
  getContainerUpdateErrorToast,
  getContainerEmptiedToast,
  getContainerEmptyErrorToast,
  getContainerDeletedToast,
  getContainerDeleteErrorToast,
  getContainerVersioningUpdatedToast,
  getContainerVersioningUpdateErrorToast,
  getContainerStaticWebsiteUpdatedToast,
  getContainerStaticWebsiteUpdateErrorToast,
} from "./ContainerToastNotifications"

interface ContainerHeaderProps {
  containerName: string
}

/**
 * Container header component for the Swift in-container (objects) page.
 *
 * Mirrors Ceph's BucketHeader position/shape: a ContentHeader with the
 * container name and an overflow actions menu. Unlike BucketHeader, there
 * are no badges and no tabs.
 */
export const ContainerHeader = ({ containerName }: ContainerHeaderProps) => {
  const { projectId, provider, storageType } = useParams({
    from: "/_auth/projects/$projectId/storage/$provider/$storageType/$containerName/objects/",
  })
  const navigate = useNavigate()
  const { t } = useLingui()

  const [activeModal, setActiveModal] = useState<ContainerModalType | null>(null)
  const closeModal = () => setActiveModal(null)

  const { permissions } = useSwiftPermissions(projectId)

  const { containerInfo: seededContainerInfo, fetchedAt } = (useLoaderData({ strict: false }) ??
    {}) as Partial<ContainerProbe>

  // The four modals genuinely consume container.count / container.bytes
  // (DeleteContainerModal's non-empty guard, EmptyContainerModal's object-count
  // hint, EditContainerMetadataModal's read-only size/count display) - unlike
  // Ceph's modals, a placeholder { count: 0, bytes: 0 } is not safe here. So we
  // fetch a real summary via getContainerMetadata (one HEAD request) instead of
  // listing every container in the account. Keep the input exactly
  // { project_id, container } so this query shares its cache entry with the
  // identical queries the modals below issue.
  const { data: containerInfo, error: containerInfoError } = trpcReact.storage.swift.getContainerMetadata.useQuery(
    { project_id: projectId, container: containerName },
    {
      enabled: !!projectId && !!containerName,
      initialData: seededContainerInfo,
      initialDataUpdatedAt: fetchedAt,
    }
  )

  const container: ContainerSummary | null = containerInfo
    ? { name: containerName, count: containerInfo.objectCount, bytes: containerInfo.bytesUsed }
    : null

  const handleAclSuccess = (containerName: string) => {
    const { message, ...options } = getContainerAclUpdatedToast(containerName)
    toast.success(message, options)
  }

  const handleAclError = (containerName: string, errorMessage: string) => {
    const { message, ...options } = getContainerAclUpdateErrorToast(containerName, errorMessage)
    toast.error(message, options)
  }

  const handlePropertiesSuccess = (containerName: string) => {
    const { message, ...options } = getContainerUpdatedToast(containerName)
    toast.success(message, options)
  }

  const handlePropertiesError = (containerName: string, errorMessage: string) => {
    const { message, ...options } = getContainerUpdateErrorToast(containerName, errorMessage)
    toast.error(message, options)
  }

  const handleEmptySuccess = (containerName: string, deletedCount: number) => {
    const { message, ...options } = getContainerEmptiedToast(containerName, deletedCount)
    toast.success(message, options)
  }

  const handleEmptyError = (containerName: string, errorMessage: string) => {
    const { message, ...options } = getContainerEmptyErrorToast(containerName, errorMessage)
    toast.error(message, options)
  }

  const handleDeleteSuccess = (containerName: string) => {
    const { message, ...options } = getContainerDeletedToast(containerName)
    toast.success(message, options)
    // The container we were browsing no longer exists - navigate back to the
    // container list instead of leaving the user on a now-dead objects page.
    navigate({
      to: "/projects/$projectId/storage/$provider/$storageType",
      params: { projectId, provider, storageType },
    })
  }

  const handleDeleteError = (containerName: string, errorMessage: string) => {
    const { message, ...options } = getContainerDeleteErrorToast(containerName, errorMessage)
    toast.error(message, options)
  }

  const handleVersioningSuccess = (containerName: string) => {
    const { message, ...options } = getContainerVersioningUpdatedToast(containerName)
    toast.success(message, options)
  }

  const handleVersioningError = (containerName: string, errorMessage: string) => {
    const { message, ...options } = getContainerVersioningUpdateErrorToast(containerName, errorMessage)
    toast.error(message, options)
  }

  const handleStaticWebsiteSuccess = (containerName: string) => {
    const { message, ...options } = getContainerStaticWebsiteUpdatedToast(containerName)
    toast.success(message, options)
  }

  const handleStaticWebsiteError = (containerName: string, errorMessage: string) => {
    const { message, ...options } = getContainerStaticWebsiteUpdateErrorToast(containerName, errorMessage)
    toast.error(message, options)
  }

  return (
    <>
      <ContentHeader
        title={containerName}
        projectId={projectId}
        actions={container ? <ContainerHeaderActions permissions={permissions} onOpenModal={setActiveModal} /> : null}
      />

      {containerInfoError && (
        <Status
          status="error"
          title={t`Failed to Load Container Information`}
          body={containerInfoError.message}
          className="mb-4"
        />
      )}

      <ManageContainerAccessModal
        isOpen={activeModal === "manageAccess"}
        container={container}
        onClose={closeModal}
        onSuccess={handleAclSuccess}
        onError={handleAclError}
      />

      <EditContainerMetadataModal
        isOpen={activeModal === "editMetadata"}
        container={container}
        onClose={closeModal}
        onSuccess={handlePropertiesSuccess}
        onError={handlePropertiesError}
        readOnly={!permissions.canUpdateContainer}
      />

      <ConfigureVersioningModal
        isOpen={activeModal === "configureVersioning"}
        container={container}
        onClose={closeModal}
        onSuccess={handleVersioningSuccess}
        onError={handleVersioningError}
      />

      <ConfigureStaticWebsiteModal
        isOpen={activeModal === "configureStaticWebsite"}
        container={container}
        onClose={closeModal}
        onSuccess={handleStaticWebsiteSuccess}
        onError={handleStaticWebsiteError}
      />

      <EmptyContainerModal
        isOpen={activeModal === "emptyContainer"}
        container={container}
        onClose={closeModal}
        onSuccess={handleEmptySuccess}
        onError={handleEmptyError}
      />

      <DeleteContainerModal
        isOpen={activeModal === "deleteContainer"}
        container={container}
        onClose={closeModal}
        onSuccess={handleDeleteSuccess}
        onError={handleDeleteError}
      />
    </>
  )
}
