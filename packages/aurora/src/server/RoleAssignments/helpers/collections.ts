import { TRPCError } from "@trpc/server"
import { z } from "zod"
import type { SignalOpenstackServiceType } from "@cobaltcore-dev/signal-openstack"
import { SignalOpenstackApiError } from "@cobaltcore-dev/signal-openstack"
import { validateAndEncodeResourceId } from "@cobaltcore-dev/signal-openstack"

// Iteration bound, not a claim about the deployment's collection size.
export const MAX_ASSIGNMENT_PAGES = 1000
export const MAX_ASSIGNMENT_RECORDS = 100_000

type Collection<T> = {
  items: T[]
  complete: boolean
}

function identityCollectionBase(endpoint: string, resource: "role_assignments" | "roles" | "groups" | "users"): URL {
  let url: URL
  try {
    url = new URL(endpoint)
  } catch {
    throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Identity endpoint is invalid." })
  }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Identity endpoint is invalid." })
  }
  const path = url.pathname.replace(/\/+$/, "")
  if (/\/v\d+(?:\.\d+)?$/.test(path) && !path.endsWith("/v3")) {
    throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "An Identity API v3 endpoint is required." })
  }
  // Service catalog endpoints may be unversioned, unlike the authentication request URL.
  url.pathname = `${path.endsWith("/v3") ? path : `${path}/v3`}/${resource}`
  return url
}

function identityReadError(status: number): TRPCError {
  const codes: Record<number, TRPCError["code"]> = {
    400: "BAD_REQUEST",
    401: "UNAUTHORIZED",
    403: "FORBIDDEN",
    404: "NOT_FOUND",
  }
  // Preserve the HTTP status without exposing upstream bodies, tokens or credentials.
  return new TRPCError({
    code: codes[status] ?? "INTERNAL_SERVER_ERROR",
    message: `Identity read request failed (HTTP ${status}).`,
  })
}

async function readIdentityResponse<T>(
  identity: SignalOpenstackServiceType,
  url: URL,
  schema: z.ZodType<T>,
  signal: AbortSignal,
  invalidMessage: string
): Promise<T> {
  signal.throwIfAborted()
  const response = await identity.get(url.href, { signal, debug: false }).catch((error: unknown) => {
    if (error instanceof SignalOpenstackApiError && typeof error.statusCode === "number")
      throw identityReadError(error.statusCode)
    throw error
  })
  if (!response.ok) throw identityReadError(response.status)
  const parsed = schema.safeParse(await response.json())
  if (!parsed.success) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: invalidMessage })
  return parsed.data
}

export async function readPrincipalReference<T>(
  identity: SignalOpenstackServiceType,
  principalType: "user" | "group",
  principalId: string,
  schema: z.ZodType<T>,
  signal: AbortSignal
): Promise<T> {
  const endpoint = identity.getEndpoint()
  if (!endpoint) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Identity endpoint is unavailable." })
  const url = identityCollectionBase(endpoint, principalType === "group" ? "groups" : "users")
  url.pathname += `/${validateAndEncodeResourceId(principalId, "Identity")}`
  return readIdentityResponse(identity, url, schema, signal, "Identity returned an invalid identity response.")
}

export async function readRoleDefinition<T>(
  identity: SignalOpenstackServiceType,
  roleId: string,
  schema: z.ZodType<T>,
  signal: AbortSignal
): Promise<T> {
  const endpoint = identity.getEndpoint()
  if (!endpoint) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Identity endpoint is unavailable." })
  const url = identityCollectionBase(endpoint, "roles")
  url.pathname += `/${validateAndEncodeResourceId(roleId, "Identity")}`
  return readIdentityResponse(identity, url, schema, signal, "Identity returned an invalid role response.")
}

/** Follow only the same collection on the same Identity endpoint. Never forward a token elsewhere. */
export function collectionUrl(link: string, base: URL, params: URLSearchParams): URL {
  let url: URL
  try {
    url = new URL(link, base)
  } catch {
    throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Identity returned an invalid collection link." })
  }
  if (url.origin !== base.origin || url.pathname !== base.pathname || url.username || url.password || url.hash) {
    throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Identity returned an unsafe collection link." })
  }
  // Preserve the selected project and query mode even if next links omit or change them.
  for (const key of [
    "scope.domain.id",
    "scope.project.id",
    "scope.system",
    "scope.OS-INHERIT:inherited_to",
    "include_subtree",
    "domain_id",
    "name",
    "user.id",
    "group.id",
    "role.id",
    "effective",
  ]) {
    url.searchParams.delete(key)
  }
  params.forEach((value, key) => url.searchParams.set(key, value))
  return url
}

export async function readCollection<
  T,
  TResponse extends {
    links?: { next?: string | null; truncated?: boolean }
    truncated?: boolean
  },
>(
  identity: SignalOpenstackServiceType,
  resource: "role_assignments" | "roles",
  params: URLSearchParams,
  schema: z.ZodType<TResponse>,
  itemsFrom: (response: TResponse) => T[],
  signal: AbortSignal
): Promise<Collection<T>> {
  const endpoint = identity.getEndpoint()
  if (!endpoint) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Identity endpoint is unavailable." })
  const base = identityCollectionBase(endpoint, resource)
  let current: URL | undefined = collectionUrl(base.href, base, params)
  const visited = new Set<string>()
  const items: T[] = []
  let complete = true

  while (current && visited.size < MAX_ASSIGNMENT_PAGES) {
    signal.throwIfAborted()
    if (visited.has(current.href)) return { items, complete: false }
    visited.add(current.href)
    const data: TResponse = await readIdentityResponse(
      identity,
      current,
      schema,
      signal,
      "Identity returned an invalid collection."
    )
    const pageItems = itemsFrom(data)
    const remaining = MAX_ASSIGNMENT_RECORDS - items.length
    items.push(...pageItems.slice(0, remaining))
    if (pageItems.length > remaining) return { items, complete: false }
    complete =
      complete && !data.truncated && !data.links?.truncated && Boolean(data.links && Object.hasOwn(data.links, "next"))
    current = data.links?.next ? collectionUrl(data.links.next, base, params) : undefined
    if (current && items.length === MAX_ASSIGNMENT_RECORDS) return { items, complete: false }
  }
  return { items, complete: complete && !current }
}
