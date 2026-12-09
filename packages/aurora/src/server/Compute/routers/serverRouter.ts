import { z } from "zod"
import { TRPCError } from "@trpc/server"
import { projectScopedProcedure, projectScopedInputSchema } from "../../trpc"
import { Server, serverSchema } from "../types/server"
import { fetchAllServers } from "../helpers/serverHelpers"
import { filterServers, sortServers } from "../helpers/filterServers"
import {
  readServerSecurityGroups,
  readAttachedVolume,
  type ServerSecurityGroup,
  type AttachedVolume,
} from "../helpers/serverRelationHelpers"

export const serversInputSchema = projectScopedInputSchema.extend({
  /** Substring match over name and id. */
  name: z.string().optional(),
  /** "key:dir", e.g. "name:asc". */
  sort: z.string().optional(),
  power_state: z.string().optional(),
  availability_zone: z.string().optional(),
  flavor: z.string().optional(),
  image: z.string().optional(),
  key_name: z.string().optional(),
  locked: z.string().optional(),
})

export const serverRouter = {
  getServerById: projectScopedProcedure
    .input(projectScopedInputSchema.extend({ serverId: z.string().uuid() }))
    .query(async ({ input, ctx }) => {
      const compute = ctx.openstack?.service("compute")
      if (!compute) {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Compute service not available" })
      }

      // Name resolution needs only the base Nova API, not microversion discovery or a full server inventory.
      const response = await compute.get(`servers/${input.serverId}`, {
        signal: ctx.signal ? AbortSignal.any([ctx.signal, AbortSignal.timeout(15_000)]) : AbortSignal.timeout(15_000),
      })
      const { server } = z
        .object({ server: serverSchema.pick({ id: true, name: true, tenant_id: true }) })
        .parse(await response.json())

      // Elevated Nova roles can show servers outside the token's project. Keep this lookup project-local.
      if (server.id !== input.serverId || server.tenant_id !== input.project_id) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Server not found in this project" })
      }
      return { id: server.id, name: server.name }
    }),
  getServersByProjectId: projectScopedProcedure
    .input(serversInputSchema)
    .query(async ({ input, ctx }): Promise<Server[]> => {
      // ctx.openstack is already rescoped to the project by projectScopedProcedure
      const compute = ctx.openstack?.service("compute")

      if (!compute) {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Compute service not available" })
      }

      // One Nova call (microversion header + servers_links pagination + address
      // normalization); the full list is reused by the detail view. Nova errors
      // (e.g. 403) and schema/pagination failures propagate so the openstack
      // error middleware can preserve their codes for the UI (Access Denied /
      // retry), instead of collapsing into a misleading empty list.
      const servers = await fetchAllServers(compute)

      // Filter and sort BFF-side, mirroring the Glance images router.
      const filtered = filterServers(servers, {
        name: input.name,
        power_state: input.power_state,
        availability_zone: input.availability_zone,
        flavor: input.flavor,
        image: input.image,
        key_name: input.key_name,
        locked: input.locked,
      })
      return sortServers(filtered, input.sort)
    }),

  /** Security groups of the server's Neutron ports (scope-local Neutron lookup, see serverRelationHelpers). */
  getServerSecurityGroups: projectScopedProcedure
    .input(projectScopedInputSchema.extend({ server_id: z.string().trim().min(1) }))
    .query(({ input, ctx }): Promise<ServerSecurityGroup[]> =>
      readServerSecurityGroups(ctx, input.project_id, input.server_id)
    ),

  /** Name of a volume attached to a server (scope-local Cinder lookup, see serverRelationHelpers). */
  getAttachedVolume: projectScopedProcedure
    .input(projectScopedInputSchema.extend({ volume_id: z.string().uuid() }))
    .query(({ input, ctx }): Promise<AttachedVolume> => readAttachedVolume(ctx, input.volume_id)),
}
