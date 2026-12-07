import { serverRouter } from "./serverRouter"
import { imageRouter } from "./imageRouter"
import { keypairRouter } from "./keypairRouter"
import { serverGroupRouter } from "./serverGroupRouter"
import { flavorRouter } from "./flavorRouter"
import { buildPermissionRouter } from "./permissionRouter"
import { auroraRouter } from "../../trpc"

export const buildComputeRouters = (policyDir: string) => ({
  compute: auroraRouter({
    ...serverRouter,
    ...flavorRouter,
    ...imageRouter,
    ...serverGroupRouter,
    // Nested so procedures read as `compute.keypairs.list`. Leaning on tRPC's
    // built-in nesting will keep each procedure name short and avoids awkward flattened
    // names like `listKeypairs` or `getKeypairsBy…`.
    keypairs: keypairRouter,
    ...buildPermissionRouter(policyDir),
  }),
})
