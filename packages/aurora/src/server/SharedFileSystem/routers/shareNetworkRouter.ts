import { TRPCError } from "@trpc/server"
import { projectScopedProcedure, projectScopedInputSchema } from "@/server/trpc"
import { shareNetworkSchema, shareNetworkIdInputSchema } from "../types/shareNetwork"
import type { ShareNetworkDetails } from "../types/shareNetwork"
import { withNeutronNames } from "../helpers/neutronNames"
import { listManila, keepProjectItems, readOwnedShareNetwork } from "../helpers/request"
import type { SharedFileSystemPermissionCheck } from "../helpers/permissions"

export const buildShareNetworkResourceRouter = (check: SharedFileSystemPermissionCheck) => ({
  listShareNetworks: projectScopedProcedure.input(projectScopedInputSchema).query(async ({ ctx }) => {
    if (!check(ctx, "shared-file-system:share_networks:list")) throw new TRPCError({ code: "FORBIDDEN" })
    return keepProjectItems(ctx, await listManila(ctx, "share-networks", "share_networks", shareNetworkSchema))
  }),
  getShareNetworkById: projectScopedProcedure
    .input(shareNetworkIdInputSchema)
    .query(async ({ ctx, input }): Promise<ShareNetworkDetails> =>
      withNeutronNames(ctx, await readOwnedShareNetwork(ctx, check, input.shareNetworkId))
    ),
})
