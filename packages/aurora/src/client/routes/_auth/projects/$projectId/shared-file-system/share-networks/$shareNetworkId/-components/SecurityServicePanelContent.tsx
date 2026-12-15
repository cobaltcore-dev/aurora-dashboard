import { useLingui } from "@lingui/react/macro"
import { Status } from "@cloudoperators/juno-ui-components"
import { trpcReact } from "@/client/trpcClient"
import { useSharedFileSystemPermissions } from "@/client/hooks/useSharedFileSystemPermissions"
import { SharedFileSystemForbiddenStatus } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/SharedFileSystemForbiddenStatus"
import { SharedFileSystemPanelLoadError } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/SharedFileSystemPanelLoadError"
import { SecurityServiceDetailsView } from "@/client/routes/_auth/projects/$projectId/shared-file-system/security-services/-components/SecurityServiceDetailsView"
import { isSecurityServiceInShareNetwork } from "./shareNetworkDetailUtils"

// A service that is not on this share network, or whose relation can't be confirmed, is shown as not found
const NOT_FOUND = { data: { code: "NOT_FOUND" } }

const isForbidden = (error: unknown) => (error as { data?: { code?: string } } | null)?.data?.code === "FORBIDDEN"

interface SecurityServicePanelContentProps {
  projectId: string
  shareNetworkId: string
  securityServiceId: string
}

/**
 * Content of the security-service Panel on a share network page. It checks `canReadSecurityServices` itself and
 * confirms the relation against the share network's security-service list (the one the tab shows).
 * Mount it only while the Panel shows this service: closing unmounts the password field and discards the value.
 */
export function SecurityServicePanelContent({
  projectId,
  shareNetworkId,
  securityServiceId,
}: SecurityServicePanelContentProps) {
  const { t } = useLingui()
  const permissions = useSharedFileSystemPermissions(projectId)

  // Same cache entry as the top-level security-service page
  const {
    data: securityService,
    status,
    error,
    refetch,
  } = trpcReact.sharedFileSystem.getSecurityServiceById.useQuery(
    { project_id: projectId, securityServiceId },
    { retry: false, enabled: permissions.canReadSecurityServices }
  )

  // Same input and cache entry as the Security Services tab's eager query
  const {
    data: shareNetworkServices,
    status: listStatus,
    error: listError,
    refetch: refetchList,
  } = trpcReact.sharedFileSystem.listSecurityServices.useQuery(
    { project_id: projectId, shareNetworkId },
    { retry: false, enabled: permissions.canListSecurityServices }
  )

  const loading = <Status status="progress" title={t`Loading Security Service Details…`} />

  const renderError = (loadError: unknown, onRetry: () => void) => (
    <SharedFileSystemPanelLoadError
      error={loadError}
      onRetry={onRetry}
      notFoundTitle={t`Security Service Not Found`}
      notFoundDescription={t`This security service does not exist or is not accessible in this project.`}
      forbiddenDescription={t`You do not have the required permissions to view this security service.`}
      errorTitle={t`Error Loading Security Service`}
      errorDescription={t`The security service could not be loaded. Try again.`}
    />
  )

  if (permissions.isPending) return loading

  if (!permissions.canReadSecurityServices) {
    return (
      <SharedFileSystemForbiddenStatus body={t`You don't have permission to view security services in this project.`} />
    )
  }

  if (status === "pending") return loading
  if (status === "error") return renderError(error, () => void refetch())

  if (!permissions.canListSecurityServices) return renderError(NOT_FOUND, () => void refetch())
  if (listStatus === "error") {
    return isForbidden(listError)
      ? renderError(NOT_FOUND, () => void refetch())
      : renderError(listError, () => void refetchList())
  }
  if (listStatus === "pending") return loading
  if (isSecurityServiceInShareNetwork(shareNetworkServices, securityServiceId) === false) {
    return renderError(NOT_FOUND, () => void refetch())
  }

  return <SecurityServiceDetailsView securityService={securityService} projectId={projectId} variant="panel" />
}
