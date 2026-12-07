import { createFileRoute, redirect } from "@tanstack/react-router"

const TAB_PERMISSIONS = [
  "shared-file-system:shares:list",
  "shared-file-system:share_networks:list",
  "shared-file-system:security_services:list",
] as const

const TAB_TARGETS = [
  "/projects/$projectId/shared-file-system/shares",
  "/projects/$projectId/shared-file-system/share-networks",
  "/projects/$projectId/shared-file-system/security-services",
] as const

// The scope opens on the first tab the user may list (Shares, Share Networks, Security Services). Without any
// listing permission, or when the check fails, it opens on Shares, where the layout shows its own denied, 401 or error state.
export const Route = createFileRoute("/_auth/projects/$projectId/shared-file-system/")({
  beforeLoad: async ({ context, params }) => {
    const allowed =
      (await context.trpcClient?.sharedFileSystem.canUser
        .query({ project_id: params.projectId, permission: [...TAB_PERMISSIONS] })
        .catch(() => [])) ?? []
    const index = allowed.findIndex(Boolean)
    throw redirect({
      to: TAB_TARGETS[index === -1 ? 0 : index],
      params,
      replace: true,
    })
  },
})
