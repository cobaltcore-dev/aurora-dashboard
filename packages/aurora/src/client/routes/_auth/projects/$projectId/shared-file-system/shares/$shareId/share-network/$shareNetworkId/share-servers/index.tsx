import { createFileRoute, redirect } from "@tanstack/react-router"

// Target of the share network's crumb on a share server opened from it: back to its Share Servers tab (under the share)
export const Route = createFileRoute(
  "/_auth/projects/$projectId/shared-file-system/shares/$shareId/share-network/$shareNetworkId/share-servers/"
)({
  beforeLoad: ({ params }) => {
    throw redirect({
      to: "/projects/$projectId/shared-file-system/shares/$shareId/share-network/$shareNetworkId",
      params,
      search: { tab: "share-servers" },
      replace: true,
    })
  },
})
