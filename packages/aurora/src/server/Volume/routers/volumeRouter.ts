import { z } from "zod"
import { TRPCError } from "@trpc/server"
import { projectScopedProcedure, projectScopedInputSchema } from "../../trpc"
import { volumeSchema, volumeIdInputSchema } from "../types/volume"
import { getVolumeService, readVolumeResponse, listVolumeResources, assertResourceProject } from "../helpers/request"
import type { VolumePermissionCheck } from "../helpers/permissions"

export const buildVolumeResourceRouter = (check: VolumePermissionCheck) => ({
  getAttachedServer: projectScopedProcedure
    .input(projectScopedInputSchema.extend({ serverId: z.string().uuid() }))
    .query(async ({ input, ctx }) => {
      const compute = ctx.openstack?.service("compute")
      if (!compute) {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Compute service not available" })
      }

      // Keep attachment name resolution local to Volume; no Compute router or inventory dependency.
      const response = await compute.get(`servers/${input.serverId}`, {
        signal: ctx.signal ? AbortSignal.any([ctx.signal, AbortSignal.timeout(15_000)]) : AbortSignal.timeout(15_000),
      })
      const { server } = z
        .object({
          server: z.object({
            id: z.string(),
            name: z.string().optional().nullable(),
            tenant_id: z.string().optional().nullable(),
          }),
        })
        .parse(await response.json())

      // Nova authorizes the read; elevated roles must still be restricted to the requested project.
      if (server.id !== input.serverId || server.tenant_id !== input.project_id) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Server not found in this project" })
      }
      return { id: server.id, name: server.name }
    }),
  listVolumes: projectScopedProcedure.input(projectScopedInputSchema).query(async ({ ctx }) => {
    if (!check(ctx, "volume:volumes:list")) throw new TRPCError({ code: "FORBIDDEN" })
    return listVolumeResources(ctx, "volumes", volumeSchema)
  }),
  getVolumeById: projectScopedProcedure.input(volumeIdInputSchema).query(async ({ ctx, input }) => {
    if (!check(ctx, "volume:volumes:read")) throw new TRPCError({ code: "FORBIDDEN" })
    const { volume } = await readVolumeResponse(
      ctx,
      getVolumeService(ctx),
      `volumes/${input.volumeId}`,
      z.object({ volume: volumeSchema })
    )
    await assertResourceProject(ctx, volume["os-vol-tenant-attr:tenant_id"], async () => {
      if (!check(ctx, "volume:volumes:list")) return false
      // Cinder lists are project-only without all_tenants, even for elevated custom roles.
      const volumes = await listVolumeResources(ctx, "volumes", volumeSchema)
      return volumes.some((item) => item.id === volume.id)
    })
    return volume
  }),
})
