import { Outlet, useMatches } from "@tanstack/react-router"
import { trpcReact } from "@/client/trpcClient"
import { useSetBreadcrumb } from "@/client/hooks/useSetBreadcrumb"
import { getSharedFileSystemDisplayName } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/shareListUtils"
import type {
  SharedFileSystemRouteId,
  SharedFileSystemRoutePath,
} from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/routeTypes"

interface ShareNetworkLayoutProps {
  projectId: string
  shareNetworkId: string
  /** Route.id of the layout route, the key of the share network's crumb */
  routeId: SharedFileSystemRouteId
  /** Route.id of the security service detail nested under this layout */
  securityServiceRouteId: SharedFileSystemRouteId
  /** Redirect route back to this share network's Security Services tab */
  securityServicesTabPath: SharedFileSystemRoutePath
  /** Route.id of the share server detail nested under this layout */
  shareServerRouteId: SharedFileSystemRouteId
  /** Redirect route back to this share network's Share Servers tab */
  shareServersTabPath: SharedFileSystemRoutePath
}

/**
 * Layout of a share network and of the security services and share servers opened from it. Owns the share
 * network's crumb (its name, the ID while loading or on error); from a security service or a share server
 * the crumb returns to the matching tab.
 */
export function ShareNetworkLayout({
  projectId,
  shareNetworkId,
  routeId,
  securityServiceRouteId,
  securityServicesTabPath,
  shareServerRouteId,
  shareServersTabPath,
}: ShareNetworkLayoutProps) {
  const matches = useMatches()
  // Same query (and cache entry) as the share network detail page
  const { data: shareNetwork } = trpcReact.sharedFileSystem.getShareNetworkById.useQuery(
    { project_id: projectId, shareNetworkId },
    { retry: false }
  )

  const openedFromSecurityServicesTab = matches.some((m) => m.routeId === securityServiceRouteId)
  const openedFromShareServersTab = matches.some((m) => m.routeId === shareServerRouteId)
  useSetBreadcrumb(routeId, shareNetwork ? getSharedFileSystemDisplayName(shareNetwork) : shareNetworkId, {
    to: openedFromSecurityServicesTab
      ? securityServicesTabPath
      : openedFromShareServersTab
        ? shareServersTabPath
        : undefined,
  })

  return <Outlet />
}
