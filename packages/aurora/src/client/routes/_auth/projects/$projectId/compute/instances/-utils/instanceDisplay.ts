import type { Server, ServerAddress } from "@/server/Compute/types/server"
import { EMPTY_VALUE } from "@/client/components/TwoColumnDescriptionList"
import { powerStateLabel } from "@/server/Compute/helpers/serverHelpers"

export { EMPTY_VALUE }
// One source of truth for the integer -> label mapping (shared with the BFF so
// the Power State column, filter and sort all use identical strings).
export { powerStateLabel }

/** Flavor display name for the list/detail (original_name, else "- -"). */
export function flavorName(server: Server): string {
  return server.flavor?.original_name || EMPTY_VALUE
}

/** Image id whether the image is returned as an object or a bare string. */
export function imageId(server: Server): string {
  const image = server.image
  if (!image) return EMPTY_VALUE
  if (typeof image === "string") return image || EMPTY_VALUE
  return image.id || EMPTY_VALUE
}

/**
 * Raw image id ("" when boot-from-volume or absent) — use when deciding
 * whether to render the image id.
 */
export function rawImageId(server: Server): string {
  const image = server.image
  if (!image) return ""
  return typeof image === "string" ? image : (image.id ?? "")
}

/**
 * Collect the instance's IP addresses across all networks, in order.
 */
export function instanceIps(server: Server): string[] {
  if (!server.addresses) return []
  return Object.values(server.addresses)
    .flat()
    .map((a) => a.addr)
    .filter((addr): addr is string => !!addr)
}

/** Unique, sorted facet of a string-valued accessor across the instances. */
function facet(servers: Server[], accessor: (s: Server) => string | null | undefined): string[] {
  const values = new Set<string>()
  servers.forEach((s) => {
    const v = accessor(s)
    if (v) values.add(v)
  })
  return Array.from(values).sort()
}

/** Unique, sorted list of availability zones present across the instances. */
export function availabilityZones(servers: Server[]): string[] {
  return facet(servers, (s) => s["OS-EXT-AZ:availability_zone"])
}

/** Unique, sorted list of flavor names (original_name) present across the instances. */
export function flavorFacet(servers: Server[]): string[] {
  return facet(servers, (s) => s.flavor?.original_name)
}

/** Unique, sorted list of statuses present across the instances. */
export function instanceStatuses(servers: Server[]): string[] {
  return facet(servers, (s) => s.status)
}

/** Unique, sorted list of power-state labels present across the instances. */
export function powerStateFacet(servers: Server[]): string[] {
  return facet(servers, (s) => powerStateLabel(s["OS-EXT-STS:power_state"]) || undefined)
}

/** A fixed (or untyped) address with the floating IPs NATed to it. */
export interface AddressEntry {
  address: ServerAddress
  floating: ServerAddress[]
}

/**
 * Nests each floating IP under the fixed IP it maps to. Nova doesn't link them explicitly, so a floating
 * IP is matched to the first fixed IP of the same port (MAC) and IP version, then of the same port.
 * Floating IPs without a matching fixed IP stay top-level.
 */
export function nestFloatingAddresses(addresses: ServerAddress[]): AddressEntry[] {
  const entries: AddressEntry[] = addresses
    .filter((address) => address.type !== "floating")
    .map((address) => ({ address, floating: [] }))

  for (const floating of addresses.filter((address) => address.type === "floating")) {
    const samePort = entries.filter((entry) => entry.address.mac_addr && entry.address.mac_addr === floating.mac_addr)
    const target = samePort.find((entry) => entry.address.version === floating.version) ?? samePort[0]
    if (target) target.floating.push(floating)
    else entries.push({ address: floating, floating: [] })
  }

  return entries
}
