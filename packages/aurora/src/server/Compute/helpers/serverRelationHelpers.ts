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
/** Max IDs per security group lookup, keeps the URL well below proxy limits. */
const SECURITY_GROUP_LOOKUP_CHUNK = 50
/** Guards against a Neutron `next` link that never ends. */
const MAX_PORT_PAGES = 50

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

const withQuery = (path: string, params: URLSearchParams) => {
  const query = params.toString()
  return query ? `${path}?${query}` : path
}

/** Relative path of Neutron's `next` page; only the ports collection is followed, never an arbitrary URL. */
function nextPortsPage(links: z.infer<typeof serverPortsResponseSchema>["ports_links"]): string | undefined {
  const next = links?.find((link) => link.rel === "next")
  if (!next) return undefined
  const url = new URL(next.href, "http://neutron.invalid/")
  if (!url.pathname.endsWith(`/${PORTS_PATH}`)) return undefined
  return withQuery(PORTS_PATH, url.searchParams)
}

/** Best-effort names: a failing lookup keeps the IDs. */
async function readSecurityGroupNames(network: Service, ids: string[]): Promise<Map<string, string>> {
  const names = new Map<string, string>()
  const chunks: string[][] = []
  for (let index = 0; index < ids.length; index += SECURITY_GROUP_LOOKUP_CHUNK)
    chunks.push(ids.slice(index, index + SECURITY_GROUP_LOOKUP_CHUNK))

  try {
    const pages = await Promise.all(
      chunks.map((chunk) => {
        const params = new URLSearchParams([...chunk.map((id) => ["id", id]), ["fields", "id"], ["fields", "name"]])
        return getJson(
          network,
          withQuery(SECURITY_GROUPS_PATH, params),
          securityGroupNamesResponseSchema,
          "Could not read security groups."
        )
      })
    )
    for (const group of pages.flatMap((page) => page.security_groups)) if (group.name) names.set(group.id, group.name)
  } catch {
    // Names are optional; the table falls back to the IDs.
  }
  return names
}

/**
 * The server's security groups, resolved from its Neutron ports (Nova only reports names, and only when its own
 * Neutron lookup succeeds): one entry per group, in first-seen order, with the ports it applies to.
 */
export async function readServerSecurityGroups(
  ctx: AuroraPortalContext,
  projectId: string,
  serverId: string
): Promise<ServerSecurityGroup[]> {
  const network = catalogService(ctx, ["network"], "network")

  // project_id keeps admin tokens to the current project's ports.
  let nextPath: string | undefined = withQuery(
    PORTS_PATH,
    new URLSearchParams({ device_id: serverId, project_id: projectId })
  )
  const ports: z.infer<typeof serverPortSchema>[] = []
  const visited = new Set<string>()
  while (nextPath && !visited.has(nextPath)) {
    if (visited.size >= MAX_PORT_PAGES)
      throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Could not read the server's ports." })
    visited.add(nextPath)
    const page = await getJson(network, nextPath, serverPortsResponseSchema, "Could not read the server's ports.")
    ports.push(...page.ports)
    nextPath = nextPortsPage(page.ports_links)
  }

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
