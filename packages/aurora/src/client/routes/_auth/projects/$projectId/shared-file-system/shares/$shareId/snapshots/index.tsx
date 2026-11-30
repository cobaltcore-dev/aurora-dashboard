import { createFileRoute, redirect } from "@tanstack/react-router"

// Target of the share's crumb on a snapshot opened from the share: back to the share's Snapshots tab
export const Route = createFileRoute("/_auth/projects/$projectId/shared-file-system/shares/$shareId/snapshots/")({
  beforeLoad: ({ params }) => {
    throw redirect({
      to: "/projects/$projectId/shared-file-system/shares/$shareId",
      params,
      search: { tab: "snapshots" },
      replace: true,
    })
  },
})
