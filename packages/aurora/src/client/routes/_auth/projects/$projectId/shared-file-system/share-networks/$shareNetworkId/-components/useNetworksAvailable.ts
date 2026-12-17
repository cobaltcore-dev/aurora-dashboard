import { useLoaderData, useRouteContext } from "@tanstack/react-router"
import { getServiceIndex } from "@/server/Authentication/helpers"

/**
 * Whether the Neutron deep-link can be shown: only when the network service is in the catalog and the
 * Networks scope is enabled — not merely because the route exists in the build.
 */
export function useNetworksAvailable(): boolean {
  const { availableServices } = useLoaderData({ from: "/_auth/projects/$projectId" })
  const { enabledServices, deniedServices } = useRouteContext({ strict: false })
  const isEnabled = (service: string) =>
    (!enabledServices || enabledServices.includes(service)) && !deniedServices?.includes(service)
  return Boolean(getServiceIndex(availableServices ?? [])["network"]) && isEnabled("networks")
}
