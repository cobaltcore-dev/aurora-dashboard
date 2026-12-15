import { z } from "zod"
import { TRPCError } from "@trpc/server"
import { projectScopedProcedure } from "@/server/trpc"
import type { AuroraPortalContext } from "@/server/context"
import {
  securityServiceSchema,
  securityServicePasswordSchema,
  listSecurityServicesInputSchema,
  securityServiceIdInputSchema,
} from "../types/securityService"
import type { SecurityServicePassword } from "../types/securityService"
import { getManilaService, readManila, listManila, keepProjectItems, assertProjectOwnership } from "../helpers/request"
import type { SharedFileSystemPermissionCheck } from "../helpers/permissions"

// Shared by getSecurityServiceById and revealSecurityServicePassword so both apply identical permission and ownership checks.
async function readOwnedSecurityService<T extends z.ZodType<{ id: string; project_id?: string | null }>>(
  ctx: AuroraPortalContext,
  check: SharedFileSystemPermissionCheck,
  securityServiceId: string,
  schema: T
): Promise<z.infer<T>> {
  if (!check(ctx, "shared-file-system:security_services:read")) throw new TRPCError({ code: "FORBIDDEN" })
  const { security_service } = (await readManila(
    ctx,
    getManilaService(ctx),
    `security-services/${securityServiceId}`,
    z.object({ security_service: schema })
  )) as { security_service: z.infer<T> }
  await assertProjectOwnership(ctx, security_service.project_id, async () => {
    if (!check(ctx, "shared-file-system:security_services:list")) return false
    const services = await listManila(ctx, "security-services", "security_services", securityServiceSchema)
    return services.some((item) => item.id === security_service.id)
  })
  return security_service
}

export const buildSecurityServiceResourceRouter = (check: SharedFileSystemPermissionCheck) => ({
  listSecurityServices: projectScopedProcedure.input(listSecurityServicesInputSchema).query(async ({ ctx, input }) => {
    if (!check(ctx, "shared-file-system:security_services:list")) throw new TRPCError({ code: "FORBIDDEN" })
    // The api-ref does not list share_network_id; Manila's controller supports it and skips project scoping on that path
    // https://opendev.org/openstack/manila/src/branch/master/manila/api/v2/security_service.py
    const services = await listManila(
      ctx,
      "security-services",
      "security_services",
      securityServiceSchema,
      input.shareNetworkId ? { share_network_id: input.shareNetworkId } : undefined
    )
    const filtered = keepProjectItems(ctx, services)
    // Defense against a deployment silently ignoring a filter: only return services associated with the requested network.
    if (input.shareNetworkId) {
      return filtered.filter((item) => !item.share_networks || item.share_networks.includes(input.shareNetworkId!))
    }
    return filtered
  }),
  getSecurityServiceById: projectScopedProcedure
    .input(securityServiceIdInputSchema)
    .query(({ ctx, input }) => readOwnedSecurityService(ctx, check, input.securityServiceId, securityServiceSchema)),
  /**
   * Returns one security service's password, and nothing else.
   *
   * Manila returns the password to anyone allowed `security_service:show`
   * (https://docs.openstack.org/api-ref/shared-file-system/#show-security-service-details), so this adds no access:
   * the permission and ownership checks are the detail read's own.
   * It is a mutation so the answer is never GET- or query-cached. The client calls it through
   * `useMutation({ gcTime: 0 })` and resets it on Hide and on unmount.
   * It is the only procedure that returns the password.
   */
  revealSecurityServicePassword: projectScopedProcedure
    .input(securityServiceIdInputSchema)
    .mutation(async ({ ctx, input }): Promise<SecurityServicePassword> => {
      const service = await readOwnedSecurityService(ctx, check, input.securityServiceId, securityServicePasswordSchema)
      return { password: service.password ?? null }
    }),
})
