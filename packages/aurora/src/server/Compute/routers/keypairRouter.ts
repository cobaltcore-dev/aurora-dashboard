import { parseOrThrow } from "@/server/helpers/parseOrThrow"
import { projectScopedProcedure, projectScopedInputSchema } from "../../trpc"
import { keypairsResponseSchema, Keypair } from "../types/keypair"
import { validateOpenstackService } from "@/server/helpers/validateOpenstackService"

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
}
