import { describe, expect, it } from "vitest"
import { isRedirect } from "@tanstack/react-router"
import { Route } from "./index"

type BeforeLoad = (ctx: { params: Record<string, string> }) => unknown

describe("snapshots of a share (shares/$shareId/snapshots)", () => {
  it("sends the share's crumb back to the share's Snapshots tab, replacing the history entry", () => {
    const beforeLoad = (Route.options as unknown as { beforeLoad: BeforeLoad }).beforeLoad
    const params = { projectId: "proj-1", shareId: "share-1" }

    let thrown: unknown
    try {
      beforeLoad({ params })
    } catch (error) {
      thrown = error
    }

    expect(isRedirect(thrown)).toBe(true)
    expect((thrown as { options: unknown }).options).toMatchObject({
      to: "/projects/$projectId/shared-file-system/shares/$shareId",
      params,
      search: { tab: "snapshots" },
      replace: true,
    })
  })
})
