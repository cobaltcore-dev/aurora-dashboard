import { createFileRoute, redirect } from "@tanstack/react-router"

// The scope opens on its first tab: the navigation and the project overview link here, the Shares list lives under /shares
export const Route = createFileRoute("/_auth/projects/$projectId/shared-file-system/")({
  beforeLoad: ({ params }) => {
    throw redirect({
      to: "/projects/$projectId/shared-file-system/shares",
      params,
      replace: true,
    })
  },
})
