import { TRPCError } from "@trpc/server"
import { encodeOpenstackPathSegment, SignalOpenstackError } from "@cobaltcore-dev/signal-openstack"
import { parseOrThrow } from "@/server/helpers/parseOrThrow"
import { validateOpenstackService } from "@/server/helpers/validateOpenstackService"
import { projectScopedProcedure, projectScopedInputSchema } from "../../trpc"
import { keypairsResponseSchema, keypairResponseSchema, getKeypairByNameInputSchema, Keypair } from "../types/keypair"

export const keypairRouter = {
  list: projectScopedProcedure.input(projectScopedInputSchema).query(async ({ ctx }): Promise<Keypair[]> => {
    const compute = ctx.openstack?.service("compute")
    validateOpenstackService(compute, "compute")

    // Keypairs are user-owned, not project-owned. Scope the list to the caller's own
    // user_id (derived from the session token, never client input) so Nova returns only
    // this user's keys. Admin cross-user listing is deliberately not surfaced (BRD §4).
    const userId = ctx.openstack?.getToken()?.tokenData?.user?.id
    const options = userId ? { queryParams: { user_id: userId } } : undefined

    // Nova errors (e.g. 403) propagate so the openstack error middleware maps them to the
    // right TRPC code for the UI (Access Denied / retry) instead of collapsing to an empty list.
    const response = await compute.get("os-keypairs", options)
    const data = await response.json()
    const { keypairs } = parseOrThrow(keypairsResponseSchema, data, "keypairRouter.list")

    // Keypair objects are structured like [{ keypair: { ... }}, { keypair: {...}}]
    // so we map them to the flat array of keypair objects [{...}, {...}]
    return keypairs.map((item) => item.keypair)
  }),

  getByName: projectScopedProcedure
    .input(getKeypairByNameInputSchema)
    .query(async ({ ctx, input }): Promise<Keypair> => {
      const compute = ctx.openstack?.service("compute")
      validateOpenstackService(compute, "compute")

      let encodedName: string
      try {
        encodedName = encodeOpenstackPathSegment(input.keypairName, "Keypair name")
      } catch (error) {
        if (error instanceof SignalOpenstackError) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Invalid keypair name",
            cause: error,
          })
        }
        throw error
      }

      // Scope to the caller's own user_id so Nova returns only this user's key.
      const userId = ctx.openstack?.getToken()?.tokenData?.user?.id
      const options = userId ? { queryParams: { user_id: userId } } : undefined

      const response = await compute.get(`os-keypairs/${encodedName}`, options)
      const data = await response.json()
      const { keypair } = parseOrThrow(keypairResponseSchema, data, "keypairRouter.getByName")

      return keypair
    }),
}
