import type { AuroraPortalContext } from "@/server/context"
import { getNetworkService } from "@/server/Network/helpers"
import { fetchNetworkSummaries, fetchSubnetSummaries } from "@/server/Network/helpers/lookupHelpers"
import type { ShareNetwork, ShareNetworkDetails } from "../types/shareNetwork"

const distinct = (values: Array<string | null | undefined>): string[] => [
  ...new Set(values.filter((value): value is string => !!value)),
]

/**
 * Adds the Neutron network and subnet names to the subnets of a share network, best effort.
 *
 * One batched lookup per resource type for the distinct IDs (prior art: `portsRouter.ts` `getById`).
 * Visibility follows Neutron policy, so a network the project can't see stays an ID. Any Neutron failure
 * returns the share network unchanged: Neutron must never fail the Manila read.
 * Used on the share-network detail only; lists never resolve names.
 * https://docs.openstack.org/api-ref/network/v2/index.html#list-networks
 */
export async function withNeutronNames(
  ctx: AuroraPortalContext,
  shareNetwork: ShareNetwork
): Promise<ShareNetworkDetails> {
  const subnets = shareNetwork.share_network_subnets ?? []
  const netIds = distinct(subnets.map((subnet) => subnet.neutron_net_id))
  const subnetIds = distinct(subnets.map((subnet) => subnet.neutron_subnet_id))
  if (netIds.length === 0 && subnetIds.length === 0) return shareNetwork

  try {
    const network = getNetworkService(ctx)
    const [networks, neutronSubnets] = await Promise.all([
      fetchNetworkSummaries(network, netIds, "sharedFileSystem.shareNetwork.networks"),
      fetchSubnetSummaries(network, subnetIds, ["id", "name"], "sharedFileSystem.shareNetwork.subnets"),
    ])
    const netNames = new Map(networks.map((item) => [item.id, item.name]))
    const subnetNames = new Map(neutronSubnets.map((item) => [item.id, item.name]))
    return {
      ...shareNetwork,
      share_network_subnets: shareNetwork.share_network_subnets?.map((subnet) => ({
        ...subnet,
        neutron_net_name: subnet.neutron_net_id ? (netNames.get(subnet.neutron_net_id) ?? null) : null,
        neutron_subnet_name: subnet.neutron_subnet_id ? (subnetNames.get(subnet.neutron_subnet_id) ?? null) : null,
      })),
    }
  } catch {
    return shareNetwork
  }
}
