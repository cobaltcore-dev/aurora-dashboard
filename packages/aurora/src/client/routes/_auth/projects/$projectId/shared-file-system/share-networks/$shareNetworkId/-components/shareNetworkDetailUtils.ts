import type { SecurityService } from "@/server/SharedFileSystem/types/securityService"
import type { ShareServer } from "@/server/SharedFileSystem/types/shareServer"

export const SHARE_NETWORK_DETAILS_TABS = ["subnets", "security-services", "share-servers"] as const
export type ShareNetworkDetailsTab = (typeof SHARE_NETWORK_DETAILS_TABS)[number]
export const DEFAULT_SHARE_NETWORK_DETAILS_TAB: ShareNetworkDetailsTab = "subnets"

/** Panels the share network detail page opens over itself: a subnet, a share server or a security service */
export const SHARE_NETWORK_PANEL_KINDS = ["subnet", "share-server", "security-service"] as const
export type ShareNetworkPanelKind = (typeof SHARE_NETWORK_PANEL_KINDS)[number]

export function isShareNetworkDetailsTab(value: unknown): value is ShareNetworkDetailsTab {
  return typeof value === "string" && SHARE_NETWORK_DETAILS_TABS.includes(value as ShareNetworkDetailsTab)
}

/** 0 = error, 1 = transitional or unknown, 2 = active, 3 = missing. */
function getShareServerStatusRank(status: string | null | undefined): number {
  const normalized = status?.toLowerCase().trim()
  if (!normalized) return 3
  if (normalized === "error" || normalized === "error_deleting" || normalized.endsWith("_error")) return 0
  if (normalized === "active") return 2
  return 1
}

/**
 * Sorts share servers attention-first: error states, then transitional ones, then active, then missing; ties by id.
 * Returns a new array; does not mutate input.
 */
export function sortShareServers(servers: ShareServer[]): ShareServer[] {
  return [...servers].sort((a, b) => {
    const rankA = getShareServerStatusRank(a.status)
    const rankB = getShareServerStatusRank(b.status)
    if (rankA !== rankB) return rankA - rankB
    return a.id.localeCompare(b.id)
  })
}

/** Whether the share network's security-service list contains the service; undefined while unknown (list not loaded or not allowed). */
export function isSecurityServiceInShareNetwork(
  services: SecurityService[] | undefined,
  securityServiceId: string
): boolean | undefined {
  if (!services) return undefined
  return services.some((service) => service.id === securityServiceId)
}
