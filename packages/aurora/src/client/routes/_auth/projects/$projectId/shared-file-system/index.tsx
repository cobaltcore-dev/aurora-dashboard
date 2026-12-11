import { createFileRoute, redirect } from "@tanstack/react-router"

// The scope has no content of its own and always opens on Shares, where the layout shows its own denied, 401 or error state.
export const Route = createFileRoute("/_auth/projects/$projectId/shared-file-system/")({
  beforeLoad: ({ params }) => {
    throw redirect({
      to: "/projects/$projectId/shared-file-system/shares",
      params,
      replace: true,
    })
  },
})
