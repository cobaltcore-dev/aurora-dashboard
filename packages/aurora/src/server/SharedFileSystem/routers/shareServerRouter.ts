import { z } from "zod"
import { TRPCError } from "@trpc/server"
import { projectScopedProcedure } from "@/server/trpc"
import {
  shareServerSchema,
  shareServerWithDetailsSchema,
  listShareServersInputSchema,
  shareServerIdInputSchema,
} from "../types/shareServer"
import type { ShareServerWithDetails } from "../types/shareServer"
import { getManilaService, readManila, keepProjectItems, readOwnedShareNetwork } from "../helpers/request"
import type { SharedFileSystemPermissionCheck } from "../helpers/permissions"

export const buildShareServerResourceRouter = (check: SharedFileSystemPermissionCheck) => ({
  listShareServers: projectScopedProcedure.input(listShareServersInputSchema).query(async ({ ctx, input }) => {
    if (!check(ctx, "shared-file-system:share_servers:list")) throw new TRPCError({ code: "FORBIDDEN" })
    await readOwnedShareNetwork(ctx, check, input.shareNetworkId)
    // No listManila: share servers have no /detail variant.
    const { share_servers } = await readManila(
      ctx,
      getManilaService(ctx),
      "share-servers",
      z.object({ share_servers: z.array(shareServerSchema) }),
      { share_network_id: input.shareNetworkId }
    )
    // Defensive double-filter: upstream index does not project-filter, and a deployment may ignore
    // the share_network_id query param, so the BFF filters by both project and share network itself.
    return keepProjectItems(ctx, share_servers).filter((server) => server.share_network_id === input.shareNetworkId)
  }),
  /**
   * Manila's show has no project check (SAP fork manila/api/v1/share_servers.py), so ownership is enforced here:
   * the server's project_id must equal the token's project. An empty project_id means its share network is gone
   * and no list can prove ownership, so it is not found either.
   * backend_details is returned only when the caller has share_server:details permission.
   */
  getShareServerById: projectScopedProcedure
    .input(shareServerIdInputSchema)
    .query(async ({ ctx, input }): Promise<ShareServerWithDetails> => {
      if (!check(ctx, "shared-file-system:share_servers:read")) throw new TRPCError({ code: "FORBIDDEN" })
      const canSeeDetails = check(ctx, "shared-file-system:share_servers:details")
      const schema = canSeeDetails ? shareServerWithDetailsSchema : shareServerSchema
      const { share_server } = await readManila(
        ctx,
        getManilaService(ctx),
        `share-servers/${input.shareServerId}`,
        z.object({ share_server: schema })
      )
      const projectId = ctx.openstack?.getToken()?.tokenData.project?.id
      if (!projectId || share_server.project_id !== projectId) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Resource not found or not accessible in this project." })
      }
      return share_server
    }),
})
