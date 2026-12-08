import { trpcReact } from "@/client/trpcClient"
import { useSharedFileSystemPermissions } from "@/client/hooks/useSharedFileSystemPermissions"
import { useRedirectWhenUnrelated } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/useRedirectWhenUnrelated"
import { SecurityServiceDetail } from "@/client/routes/_auth/projects/$projectId/shared-file-system/security-services/-components/SecurityServiceDetail"

interface SecurityServiceInShareNetworkProps {
  projectId: string
  shareNetworkId: string
  securityServiceId: string
  routeId: string
  /** Leaves for the security service's canonical address */
  onUnrelated: () => void
}

/**
 * A security service opened from a share network's Security Services tab. The relation is checked
 * against the same list the tab shows; without the right to list it the relation can't be
 * confirmed, so the page also falls back to the canonical address.
 */
export function SecurityServiceInShareNetwork({
  projectId,
  shareNetworkId,
  securityServiceId,
  routeId,
  onUnrelated,
}: SecurityServiceInShareNetworkProps) {
  const permissions = useSharedFileSystemPermissions(projectId)
  // Same query (and cache entry) as the share network's Security Services tab
  const { data: securityServices } = trpcReact.sharedFileSystem.listSecurityServices.useQuery(
    { project_id: projectId, shareNetworkId },
    { enabled: permissions.canListSecurityServices, retry: false }
  )

  const isUnrelated = permissions.isPending
    ? undefined
    : !permissions.canListSecurityServices
      ? true
      : securityServices
        ? !securityServices.some((service) => service.id === securityServiceId)
        : undefined
  useRedirectWhenUnrelated(isUnrelated, onUnrelated)

  return (
    <SecurityServiceDetail
      key={securityServiceId}
      projectId={projectId}
      securityServiceId={securityServiceId}
      routeId={routeId}
    />
  )
}
