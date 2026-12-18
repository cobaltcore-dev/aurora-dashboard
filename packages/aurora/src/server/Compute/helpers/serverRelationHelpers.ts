import { TRPCError } from "@trpc/server"
import { z } from "zod"
import { SignalOpenstackApiError, validateAndEncodeResourceId } from "@cobaltcore-dev/signal-openstack"
import type { AuroraPortalContext } from "../../context"

/*
 * Lookups the instance details need from other OpenStack services (Neutron, Cinder).
 *
 * They deliberately live in the Compute scope instead of calling the Network or Volume BFF: every scope must stay
 * self-contained and replaceable, so the requests, schemas and pagination below are scope-local and reduced to the
 * fields the instance details show (duplication over the wrong abstraction).
 */

type Service = ReturnType<NonNullable<AuroraPortalContext["openstack"]>["service"]>

const HTTP_ERROR_CODES: Record<number, TRPCError["code"]> = {
  400: "BAD_REQUEST",
  401: "UNAUTHORIZED",
  403: "FORBIDDEN",
  404: "NOT_FOUND",
}

/** The OpenStack service of a catalog type, or NOT_FOUND when the project has none. */
function catalogService(ctx: AuroraPortalContext, types: readonly string[], label: string): Service {
  const token = ctx.openstack?.getToken()
  if (!token || !ctx.openstack) throw new TRPCError({ code: "UNAUTHORIZED" })
  const type = types.find((candidate) => token.tokenData.catalog?.some((entry) => entry.type === candidate))
  if (!type) throw new TRPCError({ code: "NOT_FOUND", message: `The ${label} service is not available.` })
  return ctx.openstack.service(type)
}

/** GET + schema parse; HTTP errors map to tRPC codes without passing backend bodies through. */
async function getJson<T extends z.ZodType>(
  service: Service,
  path: string,
  schema: T,
  failureMessage: string,
  options: { headers?: Record<string, string> } = {}
): Promise<z.infer<T>> {
  const fail = (status?: number) =>
    new TRPCError({ code: (status && HTTP_ERROR_CODES[status]) || "INTERNAL_SERVER_ERROR", message: failureMessage })

  let response: Awaited<ReturnType<Service["get"]>>
  try {
    response = await service.get(path, options)
  } catch (error) {
    if (error instanceof SignalOpenstackApiError) throw fail(error.statusCode)
    throw error
  }
  if (!response.ok) throw fail(response.status)

  const result = schema.safeParse(await response.json())
  if (!result.success) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: failureMessage })
  return result.data
}

/* ------------------------------------------------------------------------------------------------------------ */
/*                                       Security groups (Neutron)                                                */
/* ------------------------------------------------------------------------------------------------------------ */

const PORTS_PATH = "v2.0/ports"
const SECURITY_GROUPS_PATH = "v2.0/security-groups"

const serverPortSchema = z.object({
  id: z.string(),
  name: z.string().nullish(),
  fixed_ips: z.array(z.object({ ip_address: z.string() })).nullish(),
  security_groups: z.array(z.string()).nullish(),
})

const serverPortsResponseSchema = z.object({
  ports: z.array(serverPortSchema),
  ports_links: z.array(z.object({ rel: z.string(), href: z.string() })).nullish(),
})

const securityGroupNamesResponseSchema = z.object({
  security_groups: z.array(z.object({ id: z.string(), name: z.string().nullish() })),
})

export interface ServerSecurityGroup {
  id: string
  /** Undefined when the name can't be resolved */
  name?: string
  /** The server's ports this security group applies to */
  ports: Array<{ id: string; name: string; ip_addresses: string[] }>
}

/** Repeated keys, e.g. `fields=id&fields=name`, as Neutron expects for list filters. */
const withQuery = (path: string, params: Array<[string, string]>) => `${path}?${new URLSearchParams(params)}`

/** Best-effort names in one request: a failing lookup keeps the IDs. */
async function readSecurityGroupNames(network: Service, ids: string[]): Promise<Map<string, string>> {
  const names = new Map<string, string>()
  try {
    const { security_groups } = await getJson(
      network,
      withQuery(SECURITY_GROUPS_PATH, [
        ...ids.map((id): [string, string] => ["id", id]),
        ["fields", "id"],
        ["fields", "name"],
      ]),
      securityGroupNamesResponseSchema,
      "Could not read security groups."
    )
    for (const group of security_groups) if (group.name) names.set(group.id, group.name)
  } catch {
    // Names are optional; the table falls back to the IDs.
  }
  return names
}

/**
 * The server's security groups. Neutron attaches security groups to ports, not servers (and Nova only reports their
 * names), so they are resolved via the server's ports: one entry per group, in first-seen order, with the ports it
 * applies to.
 *
 * Two filtered requests: the server's own ports (`device_id`, usually a handful, so a single page) and the names of
 * their groups.
 */
export async function readServerSecurityGroups(
  ctx: AuroraPortalContext,
  projectId: string,
  serverId: string
): Promise<ServerSecurityGroup[]> {
  const network = catalogService(ctx, ["network"], "network")

  // project_id keeps admin tokens to the current project's ports; `fields` limits the response to what is shown.
  const { ports, ports_links } = await getJson(
    network,
    withQuery(PORTS_PATH, [
      ["device_id", serverId],
      ["project_id", projectId],
      ["fields", "id"],
      ["fields", "name"],
      ["fields", "fixed_ips"],
      ["fields", "security_groups"],
    ]),
    serverPortsResponseSchema,
    "Could not read the server's ports."
  )
  // A server's ports never fill a Neutron page; a `next` link means an unusual page limit. Fail rather than show
  // an incomplete list.
  if (ports_links?.some((link) => link.rel === "next"))
    throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Could not read all of the server's ports." })

  const groupIds = [...new Set(ports.flatMap((port) => port.security_groups ?? []))]
  const names = groupIds.length > 0 ? await readSecurityGroupNames(network, groupIds) : new Map<string, string>()

  const groups = new Map<string, ServerSecurityGroup>()
  for (const port of ports) {
    for (const id of new Set(port.security_groups ?? [])) {
      const group = groups.get(id) ?? { id, name: names.get(id), ports: [] }
      group.ports.push({
        id: port.id,
        name: port.name ?? "",
        ip_addresses: (port.fixed_ips ?? []).map((fixedIp) => fixedIp.ip_address),
      })
      groups.set(id, group)
    }
  }
  return [...groups.values()]
}

/* Address destinations are resolved from Neutron, not from Nova's address strings (which are not resource IDs). */
export interface ServerAddressLink {
  address: string
  type: "fixed" | "floating"
  id: string
  macAddress?: string
}

export async function readServerAddressLinks(
  ctx: AuroraPortalContext,
  projectId: string,
  serverId: string
): Promise<ServerAddressLink[]> {
  const network = catalogService(ctx, ["network"], "network")
  const { ports, ports_links } = await getJson(
    network,
    withQuery(PORTS_PATH, [
      ["project_id", projectId],
      ["device_id", serverId],
      ["fields", "id"],
      ["fields", "fixed_ips"],
      ["fields", "mac_address"],
    ]),
    z.object({
      ports: z.array(
        z.object({
          id: z.string(),
          mac_address: z.string().nullish(),
          fixed_ips: z.array(z.object({ ip_address: z.string() })).nullish(),
        })
      ),
      ports_links: z.array(z.object({ rel: z.string(), href: z.string() })).nullish(),
    }),
    "Could not read the server's address links."
  )
  if (ports_links?.some((link) => link.rel === "next"))
    throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Could not read all of the server's ports." })
  if (ports.length === 0) return []

  const { floatingips, floatingips_links } = await getJson(
    network,
    withQuery("v2.0/floatingips", [
      ["project_id", projectId],
      ...ports.map((port): [string, string] => ["port_id", port.id]),
      ["fields", "id"],
      ["fields", "port_id"],
      ["fields", "floating_ip_address"],
    ]),
    z.object({
      floatingips: z.array(
        z.object({ id: z.string(), port_id: z.string().nullish(), floating_ip_address: z.string() })
      ),
      floatingips_links: z.array(z.object({ rel: z.string(), href: z.string() })).nullish(),
    }),
    "Could not read the server's address links."
  )
  if (floatingips_links?.some((link) => link.rel === "next"))
    throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Could not read all of the server's floating IPs." })

  const links: ServerAddressLink[] = ports.flatMap((port) =>
    (port.fixed_ips ?? []).map((ip) => ({
      address: ip.ip_address,
      type: "fixed" as const,
      id: port.id,
      macAddress: port.mac_address ?? undefined,
    }))
  )
  for (const floatingIp of floatingips) {
    const port = ports.find((port) => port.id === floatingIp.port_id)
    if (port)
      links.push({
        address: floatingIp.floating_ip_address,
        type: "floating",
        id: floatingIp.id,
        macAddress: port.mac_address ?? undefined,
      })
  }
  return links
}

/* ------------------------------------------------------------------------------------------------------------ */
/*                                        Attached volumes (Cinder)                                               */
/* ------------------------------------------------------------------------------------------------------------ */

const CINDER_SERVICE_TYPES = ["volumev3", "block-storage", "volume"] as const

const attachedVolumeResponseSchema = z.object({
  volume: z.object({ id: z.string(), name: z.string().nullish() }),
})

export interface AttachedVolume {
  id: string
  name: string | null
}

/** GET volumes/{id} on Cinder, reduced to the fields the attached volumes tab shows. */
export async function readAttachedVolume(ctx: AuroraPortalContext, volumeId: string): Promise<AttachedVolume> {
  const cinder = catalogService(ctx, CINDER_SERVICE_TYPES, "block storage")
  const { volume } = await getJson(
    cinder,
    `volumes/${validateAndEncodeResourceId(volumeId, "Volume")}`,
    attachedVolumeResponseSchema,
    "Could not read volume.",
    { headers: { "OpenStack-API-Version": "volume 3.0" } }
  )
  return { id: volume.id, name: volume.name ?? null }
}
