import { createFileRoute, redirect } from "@tanstack/react-router"

// Target of the share network's crumb on a security service opened from it: back to its Security Services tab
export const Route = createFileRoute(
  "/_auth/projects/$projectId/shared-file-system/share-networks/$shareNetworkId/security-services/"
)({
  beforeLoad: ({ params }) => {
    throw redirect({
      to: "/projects/$projectId/shared-file-system/share-networks/$shareNetworkId",
      params,
      search: { tab: "security-services" },
      replace: true,
    })
  },
})
